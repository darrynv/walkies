import { execFileSync } from "node:child_process";

const adb = `${process.env.HOME}/Library/Android/sdk/platform-tools/adb`;
const serial = process.env.ANDROID_SERIAL ?? "emulator-5554";
const email = process.env.TEST_USER_EMAIL;
const password = process.env.TEST_USER_PASSWORD;

if (!email || !password) {
  throw new Error("TEST_USER_EMAIL and TEST_USER_PASSWORD are required");
}

function run(args) {
  execFileSync(adb, ["-s", serial, ...args], { stdio: "ignore" });
}

function paste(value) {
  run(["shell", "cmd", "clipboard", "set", value]);
  run(["shell", "input", "keyevent", "279"]);
}

run(["shell", "input", "tap", "900", "1360"]);
run(["shell", "input", "tap", "300", "1660"]);
paste(email);
run(["shell", "input", "tap", "300", "1940"]);
paste(password);
run(["shell", "cmd", "clipboard", "set", ""]);
run(["shell", "input", "tap", "640", "2180"]);

console.log(JSON.stringify({ credentialEntryCompleted: true, clipboardCleared: true }));