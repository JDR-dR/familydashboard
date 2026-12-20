import { redirect } from "next/navigation";

/**
 * Retired in the simplification: the app is Overview, the weekly and monthly
 * meetings, Goals, Experiences, Prayer and five finance screens, nothing else.
 * Old links land on the screen that now holds this screen's records.
 */
export default function Retired() {
  redirect("/finance/investments");
}
