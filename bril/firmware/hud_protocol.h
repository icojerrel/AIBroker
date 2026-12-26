#pragma once

#include <Arduino.h>

#define HUD_MAX_CAPTION 160
#define HUD_MAX_BODY 512

inline int hudHexValue(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

inline String hudJsonEscape(const String &input) {
  String out;
  const char *hex = "0123456789abcdef";
  for (size_t i = 0; i < input.length(); i++) {
    unsigned char c = (unsigned char)input[i];
    if (c == '"' || c == '\\') {
      out += '\\';
      out += (char)c;
    } else if (c == '\n') out += "\\n";
    else if (c == '\r') out += "\\r";
    else if (c == '\t') out += "\\t";
    else if (c == '\b') out += "\\b";
    else if (c == '\f') out += "\\f";
    else if (c < 0x20) {
      out += "\\u00";
      out += hex[c >> 4];
      out += hex[c & 0x0f];
    } else {
      out += (char)c;
    }
  }
  return out;
}

inline bool hudExtractText(const String &body, String &out) {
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
      if (out.length() >= HUD_MAX_CAPTION) out = out.substring(0, HUD_MAX_CAPTION - 1);
      return out.length() > 0;
    }
    if (c != '\\') {
      if (out.length() < HUD_MAX_CAPTION) out += c;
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
        int value = hudHexValue(body[i + 1 + n]);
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
