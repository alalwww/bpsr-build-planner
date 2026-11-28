import './App.css';
import BuildPlanner from './build-planner/BuildPlanner';
import { useScrollToContentOnLandscape } from './build-planner/components/useScrollToContentOnLandscape';
import ShortUrlImporter from './build-planner/plan/ShortUrlImporter';
import ErrorBoundary from './components/ErrorBoundary';
import Footer from './Footer';
import InstalledLaunchNotice from './mobile-notice/InstalledLaunchNotice';
import MobileNotice from './mobile-notice/MobileNotice';
import { isTauri } from './platform';
import UpdateChecker from './updater/UpdateChecker';

function App() {
  useScrollToContentOnLandscape();
  return (
    <>
      {!isTauri && <MobileNotice />}
      <main>
        <ErrorBoundary>
          <BuildPlanner />
        </ErrorBoundary>
      </main>
      {!isTauri && <Footer />}
      {!isTauri && <ShortUrlImporter />}
      {!isTauri && <InstalledLaunchNotice />}
      {isTauri && <UpdateChecker />}
    </>
  );
}

export default App;
