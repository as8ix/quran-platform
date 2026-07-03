---
name: Mueen Digital Al-Qur'an Platform
colors:
  surface: '#f9f9ff'
  surface-dim: '#cfdaf2'
  surface-bright: '#f9f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f3ff'
  surface-container: '#e7eeff'
  surface-container-high: '#dee8ff'
  surface-container-highest: '#d8e3fb'
  on-surface: '#111c2d'
  on-surface-variant: '#3f4943'
  inverse-surface: '#263143'
  inverse-on-surface: '#ecf1ff'
  outline: '#6f7a72'
  outline-variant: '#bec9c1'
  surface-tint: '#076c4b'
  primary: '#004f35'
  on-primary: '#ffffff'
  primary-container: '#006948'
  on-primary-container: '#91e5bc'
  inverse-primary: '#83d7ae'
  secondary: '#712ae2'
  on-secondary: '#ffffff'
  secondary-container: '#8a4cfc'
  on-secondary-container: '#fffbff'
  tertiary: '#623c00'
  on-tertiary: '#ffffff'
  tertiary-container: '#825100'
  on-tertiary-container: '#ffcb8f'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#9ff4ca'
  primary-fixed-dim: '#83d7ae'
  on-primary-fixed: '#002114'
  on-primary-fixed-variant: '#005237'
  secondary-fixed: '#eaddff'
  secondary-fixed-dim: '#d2bbff'
  on-secondary-fixed: '#25005a'
  on-secondary-fixed-variant: '#5a00c6'
  tertiary-fixed: '#ffddb8'
  tertiary-fixed-dim: '#fcba66'
  on-tertiary-fixed: '#2a1700'
  on-tertiary-fixed-variant: '#653e00'
  background: '#f9f9ff'
  on-background: '#111c2d'
  surface-variant: '#d8e3fb'
  quran-green-deep: '#065F46'
  nfc-purple: '#7C3AED'
  sand-accent: '#FEF3C7'
  surface-light: '#F8FAFC'
  outline-muted: '#6D7A72'
typography:
  display-lg:
    fontFamily: Noto Sans Arabic
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Noto Sans Arabic
    fontSize: 32px
    fontWeight: '600'
    lineHeight: '1.2'
  headline-lg-mobile:
    fontFamily: Noto Sans Arabic
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.2'
  title-md:
    fontFamily: Noto Sans Arabic
    fontSize: 20px
    fontWeight: '600'
    lineHeight: '1.4'
  body-lg:
    fontFamily: Noto Sans Arabic
    fontSize: 18px
    fontWeight: '400'
    lineHeight: '1.6'
  body-md:
    fontFamily: Noto Sans Arabic
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  label-sm:
    fontFamily: Noto Sans Arabic
    fontSize: 13px
    fontWeight: '500'
    lineHeight: '1'
    letterSpacing: 0.05em
rounded:
  sm: 0.5rem
  DEFAULT: 1rem
  md: 1.5rem
  lg: 2rem
  xl: 3rem
  full: 9999px
spacing:
  base: 8px
  margin-mobile: 16px
  margin-desktop: 40px
  gutter: 24px
  container-max: 1280px
---

## Brand & Style

The brand personality of **Mueen** is scholarly, serene, and modern. It targets students and educators within Al-Qur'an memorization circles, aiming to evoke feelings of spiritual discipline, clarity, and technological advancement in a traditional context.

The design system follows a **Modern Glassmorphic** style. It blends traditional "Qur'anic" deep greens with a contemporary tech aesthetic, utilizing semi-transparent surfaces, soft blurs, and vibrant accent cards. The interface avoids heavy shadows in favor of tonal stacking and subtle glows, creating an "ethereal" yet functional workspace that feels light and accessible.

## Colors

The palette is rooted in **Quranic Green** (`#006948`), representing growth and tradition. This is balanced by **NFC Purple** (`#7C3AED`), which is reserved for high-interaction technological features like card scanning. 

- **Primary**: Used for main brand elements, primary actions, and active selection states.
- **Secondary (Purple)**: An "Action Accent" used for specialized hardware interactions (NFC) or premium features.
- **Surface**: A cool-toned off-white (`#F8FAFC`) is used for the background to reduce eye strain during long reading sessions.

## Typography

The typography system relies exclusively on **Noto Sans Arabic** (with **Tajawal** as a fallback) to ensure exceptional legibility for Arabic script. 

## Layout & Spacing

This system utilizes a **Fixed Grid** approach for the central content (max-width 1280px) while maintaining a fluid, centered column for mobile-first views.
- **Grid Model**: A standard 8px baseline grid drives all spacing.
- **Margins**: Mobile layouts use a 16px side margin, while desktop scales to 40px.

## Elevation & Depth

Hierarchy is established through **Glassmorphism** and **Tonal Layering**:
- **Surface Level 0**: Background (`#F8FAFC`).
- **Surface Level 1 (Cards)**: Semi-transparent white (`rgba(255, 255, 255, 0.7)`) with a `12px` backdrop blur. 
- **Surface Level 2 (Active States)**: Pure white (`#FFFFFF`) with a very soft `shadow-sm`.

## Components

### Buttons
Primary buttons are high-impact, using the Primary Green with a `rounded-3xl` shape and a heavy `shadow-xl`.

### Input Fields
Utilize the **Glassmorphic** style: 70% opacity white backgrounds with a blur. Icons are placed on the trailing side (for RTL).

### Role Selector
A segmented control style using a container-based approach.

### List Items & Cards
Cards use a subtle 1px border (`rgba(255, 255, 255, 0.3)`) to define edges against the blurred background.
