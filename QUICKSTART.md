# VOIP quick start

The applications own the call UI. MediaSFU runs headlessly for room media, and
privileged room creation/joining goes through the included backend. Never put a
real MediaSFU API key in a browser, mobile bundle, or committed environment
file.

## 1. Start the room proxy

Requires Node.js 18 or newer.

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm start
```

Set the two MediaSFU credential values only in the ignored `backend/.env`.
The default backend URL is `http://localhost:3002` and `GET /health` is the
non-secret readiness check.

The proxy exposes only:

- `POST /api/rooms/create`
- `POST /api/rooms/join`

It validates public fields, supplies fixed SIP room options, and adds the
privileged authorization header on the server.

## 2. Run one client

### React web

```powershell
cd voip_reactjs
Copy-Item .env.example .env.local
npm install
npm start
```

### React Native CLI

The Android emulator uses `http://10.0.2.2:3002`; iOS Simulator uses
`http://localhost:3002`. A physical device needs an HTTPS or LAN backend URL
that it can reach; update the constant in
`src/services/mediasfuRoomProxy.ts` for that deployment.

```powershell
cd voip_rn
npm install
npm run android
```

### Expo

```powershell
cd voip_rn_expo
Copy-Item .env.example .env.local
npm install
npm start
```

Use `http://localhost:3002` for Expo web/iOS Simulator. Android Emulator uses
`http://10.0.2.2:3002`.

### Flutter

```powershell
cd voip_flutter
flutter pub get
flutter run --dart-define=VOIP_API_URL=http://10.0.2.2:3002
```

Use `http://localhost:3002` for desktop/iOS Simulator and a reachable HTTPS or
LAN URL for a physical device.

## Headless media contract

- Read the SDK bag with `getCurrentParams()` when available.
- Do not call `getUpdatedAllParams()` from actions, polling, or rendering; it
  republishes the bag and can create feedback loops.
- Keep every `AudioGrid` component supplied by `audioOnlyStreams` mounted while
  room audio is enabled. Audio is independent of whichever visual tile is
  selected.
- The inert client credential object only satisfies the SDK prop shape. It is
  not authentication because create and join are replaced by backend adapters.

## Validation

```powershell
cd backend
npm test

cd ..\voip_reactjs
npx tsc --noEmit

cd ..\voip_rn
npx tsc --noEmit

cd ..\voip_rn_expo
npx tsc --noEmit

cd ..\voip_flutter
flutter analyze
flutter test
```

These checks cover local contracts and compilation. A complete call test also
requires configured server credentials, reachable telephony services, device
permissions, and at least two independent participants producing and receiving
media.
