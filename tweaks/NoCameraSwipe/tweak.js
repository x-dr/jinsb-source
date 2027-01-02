// No Camera Swipe for jinsb, iOS 27: a swipe on the Lock Screen no longer opens the camera.
//
// iOS can block the swipe itself: the Lock Screen asks cameraSwipeBlocked whenever a finger would move it towards the
// camera. The camera button does not ask, so it still works.
const VERSION = "1.0.0";
const block = always("CSCoverSheetView", "cameraSwipeBlocked", 1);
onSwitch(value => block(!!value));
after(1, () => log("No Camera Swipe", VERSION, "ready"));
