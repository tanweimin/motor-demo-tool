import socket
import threading
import time
import webbrowser

import uvicorn


def find_free_port(start: int = 8000) -> int:
    port = start
    while True:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                port += 1


def open_browser(port: int, delay: float = 1.5) -> None:
    def _open():
        time.sleep(delay)
        webbrowser.open(f"http://127.0.0.1:{port}")

    t = threading.Thread(target=_open, daemon=True)
    t.start()


def main() -> None:
    port = find_free_port(8000)
    open_browser(port)
    config = uvicorn.Config("app.main:app", host="127.0.0.1", port=port, log_level="info")
    server = uvicorn.Server(config)
    try:
        server.run()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
