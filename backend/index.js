import express from "express";
import cors from "cors";
import { Client } from "ssh2";
import { WebSocketServer } from "ws";

const app = express();
app.use(cors());
app.use(express.json());

const server = app.listen(3001, () => {
  console.log("Backend listening on port 3001");
});

const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  let conn;
  let shellStream;
  ws.on("message", (msg) => {
    console.log("Gelen WebSocket mesajı:", msg); // ham mesajı logla
    let obj;
    try {
      obj = JSON.parse(msg);
      console.log("Parse edilen obje:", obj); // parse edilen objeyi logla
    } catch (e) {
      console.error("Mesaj parse edilemedi:", e);
      return;
    }
    console.log("WebSocket mesajı alındı:", msg);
    try {
      const data = JSON.parse(msg);
      console.log("WebSocket mesajı parse edildi:", data);
      // ...existing code...
    } catch (err) {
      ws.send(
        JSON.stringify({
          type: "error",
          error: "WebSocket error: " + err.message,
        })
      );
    }
    try {
      const data = JSON.parse(msg);
      if (data.type === "connect") {
        // SSH bağlantısı aç
        conn = new Client();
        conn.on("ready", () => {
          conn.shell({ pty: true }, (err, stream) => {
            if (err) {
              ws.send(
                JSON.stringify({
                  type: "error",
                  error: "SSH shell error: " + err.message,
                })
              );
              conn.end();
              return;
            }
            shellStream = stream;
            stream.on("data", (chunk) => {
              ws.send(
                JSON.stringify({ type: "output", output: chunk.toString() })
              );
            });
            stream.stderr.on("data", (chunk) => {
              ws.send(
                JSON.stringify({ type: "output", output: chunk.toString() })
              );
            });
            stream.on("close", () => {
              ws.send(JSON.stringify({ type: "close" }));
              conn.end();
            });
          });
        });
        conn.on("error", (err) => {
          ws.send(
            JSON.stringify({
              type: "error",
              error: "SSH connection error: " + err.message,
            })
          );
        });
        conn.connect({
          host: data.ip,
          port: parseInt(data.port),
          username: data.user,
          password: data.password,
        });
      } else if (data.type === "command" && shellStream) {
        // Komutu shell'e yaz
        shellStream.write(data.command + "\n");
      } else if (data.type === "disconnect") {
        if (conn) conn.end();
        ws.close();
      }
    } catch (err) {
      ws.send(
        JSON.stringify({
          type: "error",
          error: "WebSocket error: " + err.message,
        })
      );
    }
  });
  ws.on("close", () => {
    if (conn) conn.end();
  });
});
