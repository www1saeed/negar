// Dev server only: the information pages load the shared styles through this module, because
// the dev server has no built stylesheet to link. Production pages link the built CSS file.
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/700.css';
import '../../ui/styles.css';
import '../site.css';
