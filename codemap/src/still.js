/* ---- Still zoom, for sketches: what is under the mouse grows into a card above a drawing that never moves. Nothing is here yet but the four places
   where the rest of the page asks. They are asked only while a sketch is open. As long as they answer "no", zooming works as in a flow.
   The wheel belongs to this file, also while a sketch is edited; clicks and drags belong to pen.js then. ---- */
/* A turn of the wheel, a pinch or the buttons: `step` above 0 goes in, at the point x, y. True when it was used here. */
function stillStep(step, x, y, near) { return false; }
/* What lies under a point when a card is open: the same form as under() gives, or null to look at the drawing itself. */
function stillUnder(x, y) { return null; }
/* Drawn above the whole sketch, below the words "not proven". */
function stillTop() {}
/* The camera is about to go elsewhere: close what is open, at once. */
function stillShut() {}
