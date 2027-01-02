import { useEffect, useState } from 'react';
import { Icon } from '@explorer/ui';
import { applicationIcons } from './application-icons';

export function ApplicationIcon({
  appKey,
  large = false,
  process = false,
}: {
  appKey: string | null | undefined;
  large?: boolean;
  process?: boolean;
}) {
  const [image, setImage] = useState<{ key: string; src: string }>();
  useEffect(() => {
    if (appKey) return applicationIcons.subscribe(appKey, (src) => setImage({ key: appKey, src }));
  }, [appKey]);
  return (
    <span className={large ? 'system-app-icon large' : 'system-app-icon'} aria-hidden="true">
      {image && image.key === appKey ? (
        <img alt="" src={image.src} draggable={false} onError={() => setImage(undefined)} />
      ) : (
        <Icon name={process ? 'list' : 'app'} />
      )}
    </span>
  );
}
