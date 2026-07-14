import { Controller, Get, Header } from "@nestjs/common";
import { Public } from "./auth/public.decorator.js";

@Controller("auth/confirmed")
export class AuthConfirmationController {
  @Get()
  @Public()
  @Header("content-type", "text/html; charset=utf-8")
  @Header("cache-control", "no-store")
  stripTokenFragment(): string {
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="refresh" content="0;url=/auth/confirmed/complete">
    <title>Confirming Walkies account</title>
  </head>
  <body><p>Confirming your Walkies account...</p></body>
</html>`;
  }

  @Get("complete")
  @Public()
  @Header("content-type", "text/html; charset=utf-8")
  @Header("cache-control", "no-store")
  complete(): string {
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Walkies account confirmed</title>
    <style>
      body { margin: 0; background: #f4f0e6; color: #17312b; font: 16px/1.6 system-ui, sans-serif; }
      main { max-width: 560px; margin: 12vh auto; padding: 32px; }
      h1 { font-size: 40px; line-height: 1.1; margin: 0 0 16px; }
      p { color: #4c554f; }
    </style>
  </head>
  <body><main><h1>Your Walkies account is confirmed.</h1><p>Return to Walkies and sign in with your email and password.</p></main></body>
</html>`;
  }
}