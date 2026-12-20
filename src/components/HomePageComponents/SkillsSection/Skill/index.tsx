import React, { ComponentType, ReactNode } from 'react';
import SkillMeter from './SkillMeter';
import styles from './index.module.scss';
import InternalLinkButton from '@/components/Button/InternalLinkButton';
import { type Skill as SkillType } from '@/types';

interface Props {
  skill: SkillType;
  order: number;
}
const SkillComponent = ({
  skill: {
    title: name,
    value: level,
    details,
    content: Content,
    accent,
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
          <SkillMeter
            level={level}
            order={order}
            className={styles['skill-meter']}
          />

          <div className={styles['knowledge-distillation']}>
            <span className={styles['liquid-thread']} />
            <span
              className={`${styles['data-fragment']} ${styles['data-fragment-1']}`}
            />
            <span
              className={`${styles['data-fragment']} ${styles['data-fragment-2']}`}
            />
            <span
              className={`${styles['data-fragment']} ${styles['data-fragment-3']}`}
            />
            <span
              className={`${styles['data-fragment']} ${styles['data-fragment-4']}`}
            />

            <div className={styles['refined-core']} title='Knowledge Crystal'>
              <div className={styles['refined-core-shape']} />
            </div>
            <span className={styles['distillation-cradle']} />
          </div>
        </div>
      </div>
      <div className={styles['connector']}></div>

      <div className={styles[`info-sec`]}>
        <div>
          {details.map(({ key, value }): ReactNode => (
            <div key={key} className={styles.Item}>
              <p className={styles[`label`]}>{key}</p>
              <p className={styles.value}>{value.join(', ')}</p>
            </div>
          ))}
        </div>

        <div className={styles['proof-panel']}>
          <div className={styles['proof-label']}>Applied in</div>
          <div className={styles['applied-list']}>
            {appliedIn.map(({ label, href, linkType }) =>
              linkType === 'internal' ? (
                <InternalLinkButton
                  key={name + label}
                  className={styles['applied-item']}
                  href={href}
                  target='_blank'
                  rel='noopener noreferrer'
                >
                  {label}&nbsp;
                  <i className='icon-open-new-tab'></i>
                </InternalLinkButton>
              ) : (
                <a
                  key={name + label}
                  className={styles['applied-item']}
                  href={href}
                  target='_blank'
                  rel='noopener noreferrer'
                >
                  {label}&nbsp;
                  <i className='icon-open-new-tab'></i>
                </a>
              )
            )}
            <div className={styles.overlay}></div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SkillComponent;
