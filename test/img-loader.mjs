// Node loader hook so the smoke test can import js/questions.js (which
// imports a .jpg asset) outside of Vite.
export async function resolve(specifier, context, nextResolve) {
  if (specifier.endsWith(".jpg") || specifier.endsWith(".png")) {
    return { url: "data:text/javascript,export default " + JSON.stringify(specifier), shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
