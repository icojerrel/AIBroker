// Bench receiver for any ESP32-S3. Prints the same /hud protocol to Serial
// so the companion can be tested before the T-Glass display is flashed.

#include <WiFi.h>
#include <WebServer.h>
#include "wifi_config.h"

#define MAX_CAPTION 160
#define MAX_BODY 512

WebServer server(80);
String caption = "wacht op tekst";

void addCors() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

int hexValue(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

bool extractText(const String &body, String &out) {
  out = "";
  int key = body.indexOf("\"text\"");
  if (key < 0) return false;
  int colon = body.indexOf(':', key);
  int firstQuote = body.indexOf('"', colon + 1);
  if (colon < 0 || firstQuote < 0) return false;

  for (int i = firstQuote + 1; i < (int)body.length(); i++) {
    char c = body[i];
    if (c == '"') {
      out.trim();
      if (out.length() >= MAX_CAPTION) out = out.substring(0, MAX_CAPTION - 1);
      return out.length() > 0;
    }
    if (c != '\\') {
      if (out.length() < MAX_CAPTION) out += c;
      continue;
    }
    if (i + 1 >= (int)body.length()) return false;
    char esc = body[++i];
    if (esc == '"' || esc == '\\' || esc == '/') out += esc;
    else if (esc == 'n') out += '\n';
    else if (esc == 'r') out += '\r';
    else if (esc == 't') out += '\t';
    else if (esc == 'b') out += '\b';
    else if (esc == 'f') out += '\f';
    else if (esc == 'u') {
      if (i + 4 >= (int)body.length()) return false;
      int code = 0;
      for (int n = 0; n < 4; n++) {
        int value = hexValue(body[i + 1 + n]);
        if (value < 0) return false;
        code = (code << 4) | value;
      }
      i += 4;
      if (code < 0x80) out += (char)code;
      else if (code < 0x800) {
        out += (char)(0xC0 | (code >> 6));
        out += (char)(0x80 | (code & 0x3F));
      } else {
        out += (char)(0xE0 | (code >> 12));
        out += (char)(0x80 | ((code >> 6) & 0x3F));
        out += (char)(0x80 | (code & 0x3F));
      }
    } else {
      return false;
    }
  }
  return false;
}

void handleStatus() {
  addCors();
  server.send(200, "application/json", "{\"ok\":true,\"ip\":\"" + WiFi.localIP().toString() + "\"}");
}

void handleHud() {
  addCors();
  if (server.header("Content-Length").toInt() > MAX_BODY) {
    server.send(413, "application/json", "{\"ok\":false}");
    return;
  }
  String text;
  if (!extractText(server.arg("plain"), text)) {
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
