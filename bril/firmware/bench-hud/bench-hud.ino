// Bench receiver for any ESP32-S3. Prints the same /hud protocol to Serial
// so the companion can be tested before the T-Glass display is flashed.

#include <WiFi.h>
#include <WebServer.h>
#include "wifi_config.h"

WebServer server(80);
String caption = "wacht op tekst";

void addCors() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

String extractText(const String &body) {
  int key = body.indexOf("\"text\"");
  if (key < 0) return "";
  int colon = body.indexOf(':', key);
  int firstQuote = body.indexOf('"', colon + 1);
  if (colon < 0 || firstQuote < 0) return "";
  String out;
  for (int i = firstQuote + 1; i < (int)body.length(); i++) {
    char c = body[i];
    if (c == '\\' && i + 1 < (int)body.length()) {
      out += body[i + 1];
      i++;
      continue;
    }
    if (c == '"') break;
    out += c;
  }
  out.trim();
  return out;
}

void handleStatus() {
  addCors();
  server.send(200, "application/json", "{\"ok\":true,\"ip\":\"" + WiFi.localIP().toString() + "\"}");
}

void handleHud() {
  addCors();
  String text = extractText(server.arg("plain"));
  if (!text.length()) {
    server.send(400, "application/json", "{\"ok\":false}");
    return;
  }
  caption = text;
  Serial.println(caption);
  server.send(200, "application/json", "{\"ok\":true}");
}

void handleOptions() {
  addCors();
  server.send(204);
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) delay(250);
  Serial.println(WiFi.localIP());

  server.on("/status", HTTP_GET, handleStatus);
  server.on("/status", HTTP_OPTIONS, handleOptions);
  server.on("/hud", HTTP_POST, handleHud);
  server.on("/hud", HTTP_OPTIONS, handleOptions);
  server.begin();
}

void loop() {
  server.handleClient();
}
