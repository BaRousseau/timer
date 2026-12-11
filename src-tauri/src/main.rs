// Hide the console window on Windows release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri_plugin_window_state::StateFlags;

fn main() {
    tauri::Builder::default()
        // Remember only where the window was left, not its size.
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::POSITION)
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error while running Timer");
}
