#[cfg(target_os = "windows")]
mod win_cursor {
    #[repr(C)]
    struct POINT {
        x: i32,
        y: i32,
    }

    extern "system" {
        fn GetCursorPos(lpPoint: *mut POINT) -> i32;
        fn GetSystemMetrics(nIndex: i32) -> i32;
    }

    pub fn normalized_cursor() -> Option<(f64, f64)> {
        unsafe {
            let mut pt = POINT { x: 0, y: 0 };
            if GetCursorPos(&mut pt) == 0 {
                return None;
            }
            let sw = GetSystemMetrics(0).max(1) as f64;
            let sh = GetSystemMetrics(1).max(1) as f64;
            let nx = ((pt.x as f64 / sw) * 2.0 - 1.0).clamp(-1.0, 1.0);
            let ny = ((pt.y as f64 / sh) * 2.0 - 1.0).clamp(-1.0, 1.0);
            Some((nx, ny))
        }
    }
}

#[tauri::command]
fn app_info() -> serde_json::Value {
    serde_json::json!({
        "name": "Zhero Studio 2.5D",
        "version": env!("CARGO_PKG_VERSION"),
        "platform": std::env::consts::OS,
        "arch": std::env::consts::ARCH
    })
}

#[tauri::command]
fn get_global_cursor_pos() -> serde_json::Value {
    #[cfg(target_os = "windows")]
    {
        if let Some((x, y)) = win_cursor::normalized_cursor() {
            return serde_json::json!({ "ok": true, "x": x, "y": y });
        }
    }
    serde_json::json!({ "ok": false, "x": 0.0, "y": 0.0 })
}

#[tauri::command]
fn set_floating_window(window: tauri::Window, always_on_top: bool, borderless: bool) -> Result<(), String> {
    window.set_always_on_top(always_on_top).map_err(|e| e.to_string())?;
    window.set_decorations(!borderless).map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![
            app_info,
            get_global_cursor_pos,
            set_floating_window
        ]);

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    }

    builder
        .run(tauri::generate_context!())
        .expect("error while running Zhero Studio 2.5D");
}
