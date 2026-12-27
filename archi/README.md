# Archi Agent-prototype

Schematische tekeningenbundel voor een AI-agent. De server maakt SVG-bladen, een materialenlijst en een controlerapport.

Dit is geen Revit-koppeling. De bladen zijn geen Revit-bestand en niet bedoeld voor uitvoering. Revit 2025 draait niet in deze omgeving, en de oorspronkelijke Archi Agent-broncode is niet openbaar.

## Wat het wel doet

- Een rechthoekig huis opbouwen uit een programma van eisen.
- Ontbrekende maten als aanname vastleggen.
- Plattegronden, gevels, doorsneden, details, installatieschema's en staten tekenen.
- Screenen tegen een kleine set openbare regels uit IRC 2021, 14.7.4 NMAC en IECC 2021.
- Consistentie bewaken tussen ruimtestaat, elektra-oppervlak en sanitairtelling.
- Het resultaat duidelijk merken als schematisch.

## Wat het niet doet

- Geen C#-invoegtoepassing voor Revit.
- Geen 600 Revit-opdrachten.
- Geen DWG-, DXF-, PDF- of IFC-lezer.
- Geen kennisbank met de volledige normtekst.
- Geen ASCE 7-, ACI 318- of vergunningsberekening.

## Gebruik

```bash
cd archi
npm install
npm test
npm run demo
npm run view
```

De demo staat in `examples/casa-tierra`. Open `http://127.0.0.1:4177`.

MCP, bijvoorbeeld in een clientconfiguratie:

```json
{
  "mcpServers": {
    "archi": {
      "type": "stdio",
      "command": "npx",
      "args": ["tsx", "/pad/naar/AIBroker/archi/src/mcp.ts"]
    }
  }
}
```

Projecten worden opgeslagen in `archi/.projects`, ook als de client de server vanuit een andere map start.
