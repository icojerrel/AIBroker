// Bench receiver for any ESP32-S3. Prints the same /hud protocol to Serial
// so the companion can be tested before the T-Glass display is flashed.
// Keep this sketch next to ../hud_protocol.h.

#include <WiFi.h>
#include <WebServer.h>
#include "wifi_config.h"
#include "../hud_protocol.h"

WebServer server(80);
String caption = "wacht op tekst";

void addCors() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

void handleStatus() {
  addCors();
  String body = "{\"ok\":true,\"ip\":\"" + WiFi.localIP().toString() + "\",\"text\":\"" + hudJsonEscape(caption) + "\"}";
  server.send(200, "application/json", body);
}

void handleHud() {
  addCors();
  if (server.header("Content-Length").toInt() > HUD_MAX_BODY) {
    server.send(413, "application/json", "{\"ok\":false}");
    return;
  }
  String text;
  if (!hudExtractText(server.arg("plain"), text)) {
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
  uint32_t start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) {
    delay(250);
  }
  if (WiFi.status() == WL_CONNECTED) Serial.println(WiFi.localIP());
  else Serial.println("wifi mislukt");

  const char *headers[] = {"Content-Length"};
  server.collectHeaders(headers, 1);
  server.on("/status", HTTP_GET, handleStatus);
  server.on("/status", HTTP_OPTIONS, handleOptions);
  server.on("/hud", HTTP_POST, handleHud);
  server.on("/hud", HTTP_OPTIONS, handleOptions);
  server.begin();
}

void loop() {
  server.handleClient();
}
