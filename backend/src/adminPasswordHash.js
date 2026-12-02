import { stdin, stdout } from "node:process";
import { hashPassword } from "./password.js";

function readHidden(prompt) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    throw new Error("Run this command in an interactive terminal so the password can be hidden.");
  }

  return new Promise((resolve, reject) => {
    const characters = [];
    let finished = false;
    stdout.write(prompt);

    const finish = (error, value) => {
      if (finished) return;
      finished = true;
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };

    const onData = (chunk) => {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") return finish(new Error("Cancelled."));
        if (character === "\r" || character === "\n") return finish(null, characters.join(""));
        if (character === "\b" || character === "\u007f") characters.pop();
        else if (character >= " ") characters.push(character);
      }
    };

    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", onData);
  });
}

try {
  const password = await readHidden("New admin password (12-128 characters): ");
  if (password.length < 12 || password.length > 128) {
    throw new Error("Password must be between 12 and 128 characters.");
  }
  const confirmation = await readHidden("Confirm password: ");
  if (password !== confirmation) throw new Error("Passwords do not match.");
  console.log(await hashPassword(password));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
