import React, { useState, useRef, useEffect } from "react";
import { Terminal } from "xterm";
import "xterm/css/xterm.css";

function App() {
  const [output, setOutput] = useState("");
  const [command, setCommand] = useState("");
  const [sshConfig, setSshConfig] = useState({
    ip: process.env.REACT_APP_SSH_IP || "",
    port: process.env.REACT_APP_SSH_PORT || "",
    user: process.env.REACT_APP_SSH_USER || "",
    password: process.env.REACT_APP_SSH_PASSWORD || "",
  });
  const [connected, setConnected] = useState(false);
  const termRef = useRef(null);
  const xtermRef = useRef(null);
  const wsRef = useRef(null);

  useEffect(() => {
    if (!xtermRef.current) {
      xtermRef.current = new Terminal();
      xtermRef.current.open(termRef.current);
    }
    xtermRef.current.clear();
    xtermRef.current.write(output);
  }, [output]);

  const handleConnect = () => {
    if (wsRef.current) wsRef.current.close();
    const ws = new window.WebSocket("ws://localhost:3001");
    wsRef.current = ws;
    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: "connect",
          ...sshConfig,
        })
      );
    };
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "output") {
        setOutput((prev) => prev + data.output);
      } else if (data.type === "error") {
        setOutput((prev) => prev + "\r\nHata: " + data.error + "\r\n");
        setConnected(false);
      } else if (data.type === "close") {
        setConnected(false);
      }
    };
    ws.onclose = () => {
      setConnected(false);
    };
    setConnected(true);
  };

  const handleSend = () => {
    if (!command || !connected || !wsRef.current) return;
    wsRef.current.send(
      JSON.stringify({
        type: "command",
        command,
      })
    );
    setCommand("");
  };

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column" }}>
      <div
        style={{
          padding: 10,
          background: "#333",
          color: "#fff",
          display: "flex",
          alignItems: "center",
        }}
      >
        <input
          type="text"
          placeholder="IP"
          value={sshConfig.ip}
          onChange={(e) => setSshConfig({ ...sshConfig, ip: e.target.value })}
          style={{ marginRight: 5 }}
        />
        <input
          type="text"
          placeholder="Port"
          value={sshConfig.port}
          onChange={(e) => setSshConfig({ ...sshConfig, port: e.target.value })}
          style={{ marginRight: 5, width: 60 }}
        />
        <input
          type="text"
          placeholder="User"
          value={sshConfig.user}
          onChange={(e) => setSshConfig({ ...sshConfig, user: e.target.value })}
          style={{ marginRight: 5 }}
        />
        <input
          type="password"
          placeholder="Password"
          value={sshConfig.password}
          onChange={(e) =>
            setSshConfig({ ...sshConfig, password: e.target.value })
          }
          style={{ marginRight: 5 }}
        />
        <button onClick={handleConnect} style={{ marginRight: 10 }}>
          Bağlan
        </button>
        <span>{connected ? "Bağlandı" : "Bağlı değil"}</span>
      </div>
      <div style={{ flex: 1, background: "#222", color: "#fff", padding: 10 }}>
        <div ref={termRef} style={{ height: "100%", width: "100%" }} />
      </div>
      <div
        style={{
          padding: 10,
          background: "#333",
          color: "#fff",
          display: "flex",
          alignItems: "center",
        }}
      >
        <textarea
          placeholder="Komut girin"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (command.trim()) handleSend();
            }
          }}
          style={{ marginRight: 5, width: 400, height: 40, resize: "none" }}
        />
        <button onClick={handleSend} disabled={!connected}>
          Komut Gönder
        </button>
      </div>
    </div>
  );
}

export default App;
