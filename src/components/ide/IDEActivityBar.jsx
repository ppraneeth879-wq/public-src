import { Icon } from '../icons';

const ACTIVITY_ITEMS = [
  { id: 'explorer', icon: 'folderOpen', title: 'Explorer' },
  { id: 'search', icon: 'search', title: 'Search' },
  { id: 'git', icon: 'branch', title: 'Source Control' },
  { id: 'extensions', icon: 'grid', title: 'Extensions' },
];

export default function IDEActivityBar({ active, onSelect }) {
  return (
    <div className="ide-activity-bar">
      <div className="ide-activity-top">
        {ACTIVITY_ITEMS.map(item => (
          <button
            key={item.id}
            className={`ide-activity-btn${active === item.id ? ' active' : ''}`}
            title={item.title}
            onClick={() => onSelect(active === item.id ? null : item.id)}
          >
            <Icon name={item.icon} size={20} />
          </button>
        ))}
      </div>
      <div className="ide-activity-bottom">
        <button className="ide-activity-btn" title="Settings">
          <Icon name="settings" size={20} />
        </button>
      </div>
    </div>
  );
}
