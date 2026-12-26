// The app calls this after every change that others should hear about, and a clock calls it every half hour.
// It takes no input and tells nothing, so it does not matter who calls.
import { deliver } from './_lib/push.js';

export async function POST() {
  await deliver();
  return new Response(null, { status: 204 });
}
