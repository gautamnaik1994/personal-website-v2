import styles from './index.module.scss';

function BlueprintGrid() {
  return (
    <div
      className={`${styles.BlueprintGrid} blueprint-grid`}
      aria-hidden='true'
    />
  );
}

export default BlueprintGrid;
