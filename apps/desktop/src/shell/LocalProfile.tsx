import nova from '../ui-assets/profiles/nova.svg';
import milo from '../ui-assets/profiles/milo.svg';
import iris from '../ui-assets/profiles/iris.svg';
import alex from '../ui-assets/profiles/alex.svg';
import sage from '../ui-assets/profiles/sage.svg';
import lee from '../ui-assets/profiles/lee.svg';
import credits from '../ui-assets/README.txt?raw';
import phosphor from '../ui-assets/phosphor.txt?raw';
import fluent from '../ui-assets/fluent-system.txt?raw';
import emoji from '../ui-assets/fluent-emoji.txt?raw';

const portraits = { nova, milo, iris, alex, sage, lee, initials: '' };
export type Profile = { name: string; avatar: keyof typeof portraits };
export function Avatar({ profile }: { profile: Profile }) {
  const initials = (profile.name.trim() || 'My workspace')
    .split(/\s+/u)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase();
  return (
    <span className="local-avatar" aria-hidden="true">
      {profile.avatar === 'initials' ? (
        initials
      ) : (
        <img alt="" src={portraits[profile.avatar]} draggable={false} />
      )}
    </span>
  );
}

export function ProfileSettings({
  heading: Heading = 'h2',
  profile,
  change,
}: {
  heading?: 'h1' | 'h2';
  profile: Profile;
  change: (p: Profile) => void;
}) {
  return (
    <section className="profile-settings">
      <Heading>Local profile</Heading>
      <label>
        Display name{' '}
        <input
          maxLength={40}
          value={profile.name}
          placeholder="My workspace"
          onChange={(e) => change({ ...profile, name: e.target.value })}
        />
      </label>
      <div role="group" aria-label="Profile picture">
        {(Object.keys(portraits) as Profile['avatar'][]).map((avatar) => (
          <button
            key={avatar}
            aria-label={'Use ' + avatar + ' avatar'}
            title={avatar}
            aria-pressed={profile.avatar === avatar}
            onClick={() => change({ ...profile, avatar })}
          >
            <Avatar profile={{ ...profile, avatar }} />
          </button>
        ))}
      </div>
      <details>
        <summary>Illustration and icon credits</summary>
        <pre>{[credits, phosphor, fluent, emoji].join('\n')}</pre>
      </details>
    </section>
  );
}
