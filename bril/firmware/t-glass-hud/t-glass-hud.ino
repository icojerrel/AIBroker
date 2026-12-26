// T-Glass V2 HUD: shows short caption lines sent by the Bril companion.
// Libraries: LilyGO T-Wristband and T-Glass, lvgl 8.4.x, SensorLib 0.1.8.
// Board: ESP32S3 Dev Module, USB CDC On Boot enabled, PSRAM QSPI, flash 4MB.

#include <LilyGo_Wristband.h>
#include <LV_Helper.h>
#include <WiFi.h>
#include <WebServer.h>
#include "wifi_config.h"

#define GlassViewableWidth 126
#define GlassViewableHeight 126
#define TOUCH_PIN 14
#define MAX_CAPTION 160
#define MAX_BODY 512

LilyGo_Class amoled;
WebServer server(80);
lv_obj_t *captionLabel = nullptr;
char caption[MAX_CAPTION] = "wacht op tekst";

String jsonEscape(const String &input) {
  String out;
  for (size_t i = 0; i < input.length(); i++) {
    char c = input[i];
    if (c == '"' || c == '\\') out += '\\';
    if (c == '\n') {
      out += "\\n";
      continue;
    }
    out += c;
  }
  return out;
}

void showCaption(const char *text) {
  strncpy(caption, text, MAX_CAPTION - 1);
  caption[MAX_CAPTION - 1] = '\0';
  if (captionLabel) lv_label_set_text(captionLabel, caption);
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

void addCors() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

void handleStatus() {
  addCors();
  String body = "{\"ok\":true,\"ip\":\"" + WiFi.localIP().toString() + "\",\"text\":\"" + jsonEscape(String(caption)) + "\"}";
  server.send(200, "application/json", body);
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
  showCaption(text.c_str());
  server.send(200, "application/json", "{\"ok\":true}");
}

void handleOptions() {
  addCors();
  server.send(204);
}

void setup() {
  Serial.begin(115200);

  if (!amoled.begin()) {
    while (true) {
      Serial.println("T-Glass niet herkend");
      delay(1000);
    }
  }

  amoled.setRotation(0);
  amoled.setBrightness(180);
  beginLvglHelper(amoled);
  lv_obj_set_style_bg_color(lv_scr_act(), lv_color_black(), 0);

  lv_obj_t *window = lv_obj_create(lv_scr_act());
  lv_obj_set_style_border_width(window, 0, 0);
  lv_obj_set_style_bg_color(window, lv_color_black(), 0);
  lv_obj_set_style_pad_all(window, 4, 0);
  lv_obj_set_size(window, GlassViewableWidth, GlassViewableHeight);
  lv_obj_align(window, LV_ALIGN_BOTTOM_MID, 0, 0);

  captionLabel = lv_label_create(window);
  lv_label_set_long_mode(captionLabel, LV_LABEL_LONG_WRAP);
  lv_obj_set_width(captionLabel, GlassViewableWidth - 8);
  lv_obj_set_style_text_color(captionLabel, lv_color_white(), 0);
  lv_label_set_text(captionLabel, "wifi...");

  pinMode(TOUCH_PIN, INPUT);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  uint32_t start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) {
    delay(250);
  }

  if (WiFi.status() == WL_CONNECTED) {
    String ip = WiFi.localIP().toString();
    showCaption(ip.c_str());
    Serial.println(ip);
  } else {
    showCaption("wifi mislukt");
    Serial.println("wifi mislukt");
  }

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
  lv_timer_handler();

  static bool wasTouched = false;
  bool touched = digitalRead(TOUCH_PIN) == HIGH;
  if (touched && !wasTouched) showCaption(" ");
  wasTouched = touched;

  delay(2);
}
