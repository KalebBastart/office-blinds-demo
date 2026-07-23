# Office Blinds Demo

Complete Angular + Three.js scene app.

## Install

```powershell
npm install
```

## Run

```powershell
npm start
```

Open:

```text
http://localhost:4200
```

The Go WebSocket API must be running at:

```text
ws://localhost:8080/ws
```

## Blind speed

Change this value in `src/app/app.component.ts`:

```ts
private readonly blindTravelTimeSeconds = 18;
```

Higher number = slower movement.
