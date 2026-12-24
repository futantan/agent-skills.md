import { Instrument_Serif } from "next/font/google";

// The author card's typeface: the name and the figures are set in it, on the
// page as in the social image. Only the author pages load it.
export const cardSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});
