import PlatformNav from '../components/PlatformNav';
import QauliumIDE from '../components/ide/QauliumIDE';
import './notebook.css';

export default function NotebookPage() {
  return (
    <div className="lab-host-shell">
      <PlatformNav />
      <main className="lab-host-page">
        <QauliumIDE />
      </main>
    </div>
  );
}
