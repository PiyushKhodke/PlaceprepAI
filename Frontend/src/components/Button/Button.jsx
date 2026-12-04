import React from 'react';
import styles from './Button.module.scss';

/**
 * Button — Reusable button component.
 *
 * @param {'primary'|'secondary'|'ghost'|'danger'|'outline'} variant
 * @param {'sm'|'md'|'lg'|'icon'} size
 * @param {boolean} loading
 * @param {boolean} full - full width
 * @param {React.ReactNode} leftIcon
 * @param {React.ReactNode} rightIcon
 */
const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  full = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  as: Tag = 'button',
  ...props
}) => {
  const classes = [
    styles.btn,
    styles[`btn--${variant}`],
    size !== 'md' && styles[`btn--${size}`],
    full && styles['btn--full'],
    loading && styles['btn--loading'],
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <span className={styles.spinner} aria-hidden="true" />}
      {!loading && leftIcon && <span aria-hidden="true">{leftIcon}</span>}
      {children && <span>{children}</span>}
      {!loading && rightIcon && <span aria-hidden="true">{rightIcon}</span>}
    </Tag>
  );
};

export default Button;
