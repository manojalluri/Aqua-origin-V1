# Aqua Origin farmer app (Android and iOS)

## Try it on your phone

1. Install **Node.js 22.13 or newer** on the computer.
2. Start the server first (in the folder above, double-click `start-windows.bat`) and leave it running.
3. Find the computer's IP address: open Command Prompt, type `ipconfig`, read "IPv4 Address" (for example `192.168.1.20`).
4. In this `mobile` folder, copy `.env.example` to a new file named `.env` and put that address in it.
5. In Command Prompt, inside this folder:

       npm install
       npx expo start

6. Install **Expo Go** from Google Play or the App Store. Connect the phone to the same Wi-Fi.
   Android: scan the QR code from inside Expo Go. iPhone: scan it with the Camera app.

If the phone cannot connect, allow Node.js through Windows Firewall (private networks).
If Expo Go says the project is incompatible, its version does not match Expo SDK 58; use a development build instead.

## Make installable apps

This needs a free Expo account, and the server hosted at an `https://` address set in `.env`
(or as an EAS environment variable, because `.env` is not uploaded).

    npx eas-cli@latest build --platform android
    npx eas-cli@latest build --platform ios

Publishing needs a Google Play developer account, and an Apple Developer Program membership for iPhone.
The iOS build runs in Expo's cloud, so no Mac is needed.

## Good to know

- Farmers sign in with the same account on the app and the website. The sign-in token is kept in the phone's secure storage.
- Pond records stay on the phone. They are not uploaded or backed up.
- Notifications appear inside the app only. There are no push notifications yet.
- The advisor gives ready-made answers (editable in Admin → Farm Content). It is not AI. Have an aquaculture technician check the text.
- Weather comes from Open-Meteo. Its free service is for non-commercial use; a business needs a paid plan.
- Translations cover menus and main headings. Ask a native speaker to check them.
- The advisor's photo check reads the average colour of a pond photo on the phone; the photo is not uploaded. It is a rough guess that the farmer can change.
- After updating the code, run `npm install` again before `npx expo start`.

## Code

    App.tsx          opening animation, header, tabs, navigation
    src/api.ts       server calls and sign-in token
    src/screens/     one file per area
    npm run typecheck
