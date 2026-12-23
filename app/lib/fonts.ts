import localFont from "next/font/local";

// Inter is self-hosted so the build doesn't download it from Google Fonts:
// that download failed on the Azure build agent (next/font got a font URL
// with no file extension). One variable file covers weights 300-900.
// Source: Google Fonts, Inter v21, latin subset (SIL Open Font License).
export const inter = localFont({
  src: "../fonts/inter-latin-variable.woff2",
  weight: "300 900",
  style: "normal",
  display: "swap",
});
