# Bril

Eerste DIY-bril met één functie: live ondertiteling rechtsboven in beeld.

De companion op de telefoon of laptop luistert, kort de tekst in tot het prisma van 126×126, en stuurt de regel naar de bril. De firmware tekent alleen die regel.

## Waarom niet de onderdelenlijst uit de Alibaba-gids

Een transparante OLED van 0,96 inch vlak voor het oog is niet scherp te zien. Het oog kan op die afstand niet scherpstellen. Een leesbaar beeld vraagt een collimerende lens en een prisma of combiner. De LILYGO T-Glass V2 heeft dat prisma al, samen met een ESP32-S3.

OpenGlass en omiGlass zijn een andere, goedkopere bouw: camera en microfoon op een XIAO ESP32S3 Sense, zonder scherm. Het antwoord komt dan op de telefoon.

## Starten

```bash
cd bril
npm test
npm start
```

Open daarna `http://127.0.0.1:4173` op dezelfde computer. Vanaf een telefoon op hetzelfde netwerk: het LAN-adres van de laptop, poort 4173.

- **Voorbeeldgesprek** zet Nederlandse regels op het glas, zonder microfoon.
- **Luisteren** gebruikt spraakherkenning van de browser.
- **Bouw** legt de onderdelen en de volgorde uit.

## Firmware

1. Flash eerst LilyGO `GlassHelloWorld` op een T-Glass V2.
2. Kopieer `firmware/t-glass-hud/wifi_config.h.example` naar `wifi_config.h`.
3. Flash `firmware/t-glass-hud`. Laat `firmware/hud_protocol.h` naast die map staan; beide sketches lezen de tekst daaruit.
4. Vul het getoonde IP-adres in op de companionpagina.

`firmware/bench-hud` spreekt hetzelfde protocol en print de regels naar Serial. Handig op een losse ESP32-S3, nog zonder prisma. Kopieer daarvoor `firmware/bench-hud/wifi_config.h.example` naar `wifi_config.h`.

De bril heeft geen wachtwoord op `/hud`. Alleen gebruiken op een eigen netwerk.

## Veiligheid

Niet dragen in het verkeer. De lithiumcel alleen laden via het bord, en niet gebruiken als de cel bol staat. Deze bouw heeft geen camera.
