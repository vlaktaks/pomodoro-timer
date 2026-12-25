// Prevents an extra console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    if matches!(
        std::env::args().nth(1).as_deref(),
        Some("--version" | "-v" | "version")
    ) {
        println!("pomodoro-timer-web {}", env!("CARGO_PKG_VERSION"));
        return;
    }

    pomodoro_timer_lib::run();
}
