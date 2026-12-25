use std::io::Write;

use tauri::plugin::{Builder as PluginBuilder, TauriPlugin};
use tauri::{Manager, Runtime, Url};

/// Write a backup JSON file to the user's Downloads directory without
/// overwriting existing files (browser download semantics for the desktop app).
#[tauri::command]
fn save_export(app: tauri::AppHandle, json: String) -> Result<String, String> {
    let dir = app
        .path()
        .download_dir()
        .or_else(|_| app.path().home_dir().map(|home| home.join("Downloads")))
        .map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    for i in 0..1000 {
        let name = if i == 0 {
            "pomodoro-export.json".to_string()
        } else {
            format!("pomodoro-export ({i}).json")
        };
        let path = dir.join(name);
        match std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&path)
        {
            Ok(mut file) => {
                if let Err(e) = file.write_all(json.as_bytes()) {
                    drop(file);
                    let _ = std::fs::remove_file(&path);
                    return Err(e.to_string());
                }
                return Ok(path.to_string_lossy().into_owned());
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("could not find a free export filename".into())
}

fn is_allowed_navigation(url: &Url, dev: bool) -> bool {
    // Production assets are embedded and served from Tauri's local protocol.
    if url.scheme() == "tauri" && url.host_str() == Some("localhost") {
        return true;
    }
    if url.scheme() == "http" && url.host_str() == Some("tauri.localhost") {
        return true;
    }
    // Vite dev server only in debug builds.
    dev && url.scheme() == "http" && url.host_str() == Some("localhost") && url.port() == Some(5173)
}

fn allowed_navigation(url: &Url) -> bool {
    is_allowed_navigation(url, cfg!(debug_assertions))
}

fn local_only_plugin<R: Runtime>() -> TauriPlugin<R> {
    PluginBuilder::new("local-only")
        .on_navigation(|_webview, url| allowed_navigation(url))
        .build()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // GLib takes the Wayland app_id / X11 WM_CLASS from the program name.
    // Set it to the bundle identifier so Hyprland and the desktop file match.
    #[cfg(target_os = "linux")]
    glib::set_prgname(Some("io.github.vlaktaks.pomodoro"));

    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        // Must be registered first so a second launch is intercepted before setup.
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }));
    }

    builder
        .plugin(local_only_plugin())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![save_export])
        .run(tauri::generate_context!())
        .expect("error while running Pomodoro Timer");
}

#[cfg(test)]
mod tests {
    use super::is_allowed_navigation;
    use tauri::Url;

    #[test]
    fn navigation_is_restricted_to_local_app_content() {
        let prod = |s: &str| is_allowed_navigation(&Url::parse(s).unwrap(), false);
        assert!(prod("tauri://localhost/index.html"));
        assert!(prod("http://tauri.localhost/index.html"));
        assert!(!prod("https://github.com/vlaktaks/pomodoro-timer"));
        assert!(!prod("http://localhost:5173/"));
        assert!(!prod("https://tauri.localhost/"));
        assert!(!prod("http://tauri.localhost.evil.test/"));
    }

    #[test]
    fn dev_server_is_allowed_only_in_dev() {
        let url = Url::parse("http://localhost:5173/").unwrap();
        assert!(is_allowed_navigation(&url, true));
        assert!(!is_allowed_navigation(&url, false));
        assert!(!is_allowed_navigation(
            &Url::parse("http://localhost:4173/").unwrap(),
            true
        ));
    }
}
