import React from 'react';
import styles from './index.module.scss';

interface Props {
  children: React.ReactNode;
  className?: string;
  isMainContainer?: boolean;
}

const Container = ({
  children,
  className = ``,
  isMainContainer = false,
}: Props) => {
  if (isMainContainer) {
    return (
      <main
        role='main'
        className={`
        ${styles.Container}
        ${className}`}
      >
        {children}
      </main>
    );
  }

  return (
    <div
      className={`
    ${styles.Container}
    ${className}`}
    >
      {children}
    </div>
  );
};

export default Container;
