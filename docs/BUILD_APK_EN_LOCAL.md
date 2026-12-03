# Compiler l'APK sur ton PC Linux

Alternative à GitHub Actions. Compte 30 minutes la première fois (téléchargement du SDK).

## 1. Prérequis

- **Node.js 22 ou plus**, **npm**
- **JDK 21**
- **Android SDK** (plateforme 36), via Android Studio ou les « command-line tools »

### Arch Linux

```bash
sudo pacman -S --needed nodejs npm jdk21-openjdk unzip android-tools
sudo archlinux-java set java-21-openjdk
```

### Debian 13 (trixie)

Le paquet `nodejs` de Debian est trop ancien (Capacitor 8 veut Node ≥ 22). Installe Node via nvm :

```bash
sudo apt install -y openjdk-21-jdk unzip curl adb
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.bashrc
nvm install 22
```

### Android SDK (sans Android Studio)

1. Télécharge « **Command line tools only** » pour Linux sur https://developer.android.com/studio (bas de page).
2. Puis :

```bash
mkdir -p ~/Android/Sdk/cmdline-tools
unzip ~/Téléchargements/commandlinetools-linux-*_latest.zip -d ~/Android/Sdk/cmdline-tools
mv ~/Android/Sdk/cmdline-tools/cmdline-tools ~/Android/Sdk/cmdline-tools/latest
echo 'export ANDROID_HOME=$HOME/Android/Sdk' >> ~/.bashrc
echo 'export PATH=$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH' >> ~/.bashrc
source ~/.bashrc
yes | sdkmanager --licenses
sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"
```

(Le dossier de téléchargement peut s'appeler `~/Downloads` selon ta langue.)
Avec Android Studio : installe-le, ouvre « SDK Manager », installe Android 16 (API 36), puis définis `ANDROID_HOME=$HOME/Android/Sdk`.

## 2. Compiler

```bash
cd rack-and-root-android
npm install
npm run android:add      # une seule fois : crée le dossier android/
npm run assets           # icônes et splash (facultatif)
npm run build:debug      # synchronise, applique les réglages, compile
```

APK généré : `android/app/build/outputs/apk/debug/app-debug.apk`

La clé debug du projet (`keystore/debug.keystore.b64`) est appliquée automatiquement : l'APK compilé sur ton PC a **la même signature** que celui de GitHub. Tu peux alterner sans désinstaller.

## 3. Installer sur le téléphone

**Avec adb** (câble USB) :

1. Sur le téléphone : Paramètres → À propos → touche 7 fois « Numéro de build » → retour → Options pour les développeurs → active **Débogage USB**.
2. Branche le câble, accepte l'empreinte RSA sur le téléphone.
3. Lance :

```bash
adb devices
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

**Sans adb** : copie le `.apk` sur le téléphone (câble, Nextcloud…) et ouvre-le (voir `BUILD_APK_SANS_COMMANDE.md`, étape 6).

## 4. Mettre à jour le jeu

```bash
# rack-and-root-web.zip contient index.html et assets/
rm -rf www/* && unzip -o ~/Téléchargements/rack-and-root-web.zip -d www/
npm run build:debug
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## Clé release (optionnel)

```bash
keytool -genkeypair -v -keystore rack-and-root-release.keystore -storetype PKCS12 \
  -alias rackandroot -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 rack-and-root-release.keystore > release.b64
```

- Garde le `.keystore` et son mot de passe **en lieu sûr** (perdu = plus de mises à jour possibles).
- Pour GitHub : crée les secrets `RELEASE_KEYSTORE_BASE64` (contenu de `release.b64`), `RELEASE_STORE_PASSWORD`, `RELEASE_KEY_ALIAS` (`rackandroot`), `RELEASE_KEY_PASSWORD` (= même mot de passe en PKCS12).
- En local :

```bash
export RELEASE_KEYSTORE_BASE64=$(cat release.b64) RELEASE_STORE_PASSWORD='…' RELEASE_KEY_ALIAS=rackandroot
npm run build:release
```

## Si ça ne marche pas

| Erreur | Solution |
|---|---|
| `npm ERR! engine` / `Unsupported engine` | Node trop ancien : `node -v` doit afficher v22 ou plus. |
| `SDK location not found` | `ANDROID_HOME` n'est pas défini : refais `source ~/.bashrc`, ou crée `android/local.properties` avec `sdk.dir=/home/TOI/Android/Sdk`. |
| `Unsupported class file major version` / erreur Java | Mauvais JDK : `java -version` doit afficher 21. Sur Arch : `sudo archlinux-java set java-21-openjdk`. |
| `License for package … not accepted` | `yes \| sdkmanager --licenses` |
| `projet android/ absent` | Lance `npm run android:add` une fois. |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Signature différente déjà installée : exporte la sauvegarde, `adb uninstall fr.mmariet.rackandroot`, réinstalle. |
| `adb devices` vide | Câble « charge seule », ou débogage USB non autorisé : change de câble, réaccepte l'empreinte. |
