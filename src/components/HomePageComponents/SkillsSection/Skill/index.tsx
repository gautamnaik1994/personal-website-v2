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
    impact,
    appliedIn,
  },
  order,
  ...props
}: Props): React.ReactNode => {
  return (
    <div
      className={styles.Skill}
      {...props}
      style={{ '--accent': accent } as React.CSSProperties}
    >
      <div className={styles['left-sec']}>
        <div className={styles[`box-title`]}>{name}</div>

        <div className={styles['liquid-narrative']} aria-hidden='true'>
          <SkillMeter level={level} order={order} />

          <div className={styles['knowledge-distillation']}>
            <span className={styles['liquid-thread']} />
            <span
              className={`${styles['data-fragment']} ${styles['data-fragment-left']}`}
            />
            <span
              className={`${styles['data-fragment']} ${styles['data-fragment-center']}`}
            />
            <span
              className={`${styles['data-fragment']} ${styles['data-fragment-right']}`}
            />
            <span className={styles['refined-core']} />
            <span className={styles['distillation-cradle']} />
          </div>
        </div>

        <p className='screen-reader-text'>{tagline}</p>
      </div>

      {/* <div className={styles.connector} aria-hidden='true'>
        <span className={styles['connector-particle']} />
        <span className={styles['connector-particle']} />
        <span className={styles['connector-particle']} />
      </div> */}

      <div className={styles[`info-sec`]}>
        <div className={styles.details}>
          {details.map(({ key, value }): ReactNode => (
            <div key={key} className={styles.Item}>
              <p className={styles[`label`]} style={{ color: accent }}>
                {key}
              </p>
              <p className={styles.value}>{value.join(', ')}</p>
            </div>
          ))}
        </div>

        <div className={styles['proof-panel']}>
          <div className={styles['impact-block']}>
            <div className={styles['proof-label']}>Impact</div>
            <p className={styles.impact}>{impact}</p>
          </div>

          <div className={styles['applied-in']}>
            <div className={styles['proof-label']}>Applied in</div>
            <div className={styles['applied-list']}>
              {appliedIn.map(({ label, href }) =>
                href ? (
                  <a
                    key={label}
                    className={styles['applied-item']}
                    href={href}
                    target='_blank'
                    rel='noopener noreferrer'
                  >
                    {label}&nbsp;
                    <span className='icon-open-new-tab'></span>
                  </a>
                ) : (
                  <span
                    key={label}
                    className={`${styles['applied-item']} ${styles['applied-item-static']}`}
                  >
                    {label}
                    <span className='icon-open-new-tab'></span>
                  </span>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SkillComponent;
