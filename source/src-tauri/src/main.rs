#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::process::Command;
use std::time::{Duration, Instant};
use tauri::{Manager, WindowEvent};

const PORT: u16 = 17563;
const PAGE: &str = "<!doctype html><meta charset=utf-8><body style='font-family:sans-serif;background:#111;color:#fff;text-align:center;padding-top:80px'><h2 id=m>Вход…</h2><script>const t=new URLSearchParams(location.hash.slice(1)).get('access_token');if(t){fetch('/token?t='+encodeURIComponent(t)).then(()=>{document.getElementById('m').textContent='Готово! Закрой вкладку и вернись в чат.'})}else{document.getElementById('m').textContent='Вход не удался или отменён'}</script>";

fn respond(s: &mut TcpStream, body: &str) {
    let r = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        body.len(), body
    );
    let _ = s.write_all(r.as_bytes());
}

fn open_url(url: &str) {
    #[cfg(target_os = "windows")]
    { let _ = Command::new("rundll32").args(["url.dll,FileProtocolHandler", url]).spawn(); }
    #[cfg(target_os = "macos")]
    { let _ = Command::new("open").arg(url).spawn(); }
    #[cfg(target_os = "linux")]
    { let _ = Command::new("xdg-open").arg(url).spawn(); }
}

// открывает Twitch в браузере, ждёт возврата на localhost и отдаёт токен
#[tauri::command]
async fn twitch_login(client_id: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        let listener = TcpListener::bind(("127.0.0.1", PORT)).map_err(|_| "Порт 17563 занят, закрой другие копии программы".to_string())?;
        listener.set_nonblocking(true).map_err(|e| e.to_string())?;
        let url = format!(
            "https://id.twitch.tv/oauth2/authorize?client_id={}&redirect_uri=http://localhost:{}&response_type=token&scope=moderator:manage:banned_users",
            client_id, PORT
        );
        open_url(&url);
        let start = Instant::now();
        while start.elapsed() < Duration::from_secs(180) {
            match listener.accept() {
                Ok((mut s, _)) => {
                    s.set_nonblocking(false).ok();
                    s.set_read_timeout(Some(Duration::from_secs(2))).ok();
                    let mut buf = [0u8; 4096];
                    let n = s.read(&mut buf).unwrap_or(0);
                    let req = String::from_utf8_lossy(&buf[..n]).to_string();
                    let line = req.lines().next().unwrap_or("");
                    if let Some(rest) = line.strip_prefix("GET /token?t=") {
                        let tok = rest.split(' ').next().unwrap_or("").to_string();
                        respond(&mut s, "ok");
                        return Ok(tok);
                    }
                    respond(&mut s, PAGE);
                }
                Err(_) => std::thread::sleep(Duration::from_millis(100)),
            }
        }
        Err("Время вышло, попробуй ещё раз".to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![twitch_login])
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "settings" {
                    api.prevent_close(); // настройки только прячем
                    let _ = window.hide();
                } else {
                    window.app_handle().exit(0);
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("ошибка запуска");
}
