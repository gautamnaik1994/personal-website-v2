import React, { ComponentType, ReactNode } from 'react';
import SkillMeter from './SkillMeter';
import styles from './index.module.scss';
import { type Skill as SkillType } from '@/types';

interface Props {
  skill: SkillType;
  order: number;
}

const config_v2 = [`#4facfe`, `#43e97b`, `#f7b71d`];

const SkillComponent = ({
  skill: {
    title: name,
    value: level,
    details,
    content: Content,
    accent,
    tagline,
    badge,
    impact,
    appliedIn,
  },
  order,
  ...props
}: Props): React.ReactNode => {
  return (
    <div className={styles.Skill} {...props}>
      <div className={styles['left-sec']}>
        <div className={styles[`box-title`]}>{name}</div>
        <SkillMeter level={level} order={order} />
      </div>

      <div className={styles[`info-sec`]}>
        <div>
          {tagline} | {badge}
        </div>

        {details.map(({ key, value }, i: number): ReactNode => (
          <div key={key} className={styles.Item}>
            <div className={styles[`label`]} style={{ color: accent }}>
              {key}
            </div>
            <div className='value'>{value.join(`, `)}</div>
          </div>
        ))}
        <div>{impact}</div>
        {appliedIn.map((item, i: number) => (
          <a key={i} href={item.href} target='_blank' rel='noopener noreferrer'>
            {item.label}&emsp;
          </a>
        ))}

        {Content && (
          <div className={styles.content}>
            <Content />
          </div>
        )}
      </div>
    </div>
  );
};

export default SkillComponent;
