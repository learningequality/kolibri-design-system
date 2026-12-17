<template>

  <li
    class="ui-menu-option"
    @focusin="isActive = true"
    @focusout="isActive = false"
    :role="isDivider ? 'separator' : 'none'"
    :class="classes"
    :style="activeStyle"
  >
    <component
      :is="isAnchor ? 'a' : 'div'"
      v-if="!isDivider"
      class="ui-menu-option-wrapper"
      role="menuitem"
      tabindex="-1"
      supports-modality="keyboard"
      :aria-disabled="disabled ? 'true' : null"
      :href="disabled ? null : href"
      :target="isAnchor && !disabled ? target : null"
    >
      <slot>
        <div class="ui-menu-option-content">
          <KIcon
          class="k-icon"
            v-if="icon"
            :icon="icon"
          />

          <div class="ui-menu-option-text">
            {{ label }}
          </div>

          <div v-if="secondaryText" class="ui-menu-option-secondary-text">
            {{ secondaryText }}
          </div>
        </div>
      </slot>
    </component>

  </li>

</template>


<script>

  import UiIcon from './UiIcon.vue';
  import globalThemeState from '../styles/globalThemeState';


  export default {
    name: 'UiMenuOption',

    components: {
      UiIcon,
    },

    data:() => ({
      isActive: false,
    }),

    props: {
      type: String,
      label: String,
      href: String,
      target: String,
      icon: String,
      iconProps: {
        type: Object,
        default() {
          return {};
        },
      },
      secondaryText: String,
      disabled: {
        type: Boolean,
        default: false,
      },
    },

    computed: {
      classes() {
        return {
          'is-divider': this.isDivider,
          'is-disabled': this.disabled,
          'is-anchor': this.isAnchor,
          'is-active': this.isActive,
        };
      },

      activeStyle() {
        return this.isActive ? {...this.$coreOutline, outlineOffset: '-2px' } : {}
      },
      isDivider() {
        return this.type === 'divider';
      },

      isAnchor() {
        return !this.isDivider && this.href !== undefined;
      },
    },
  };

</script>


<style lang="scss">

  /* stylelint-disable */

  @import './styles/imports';

  .ui-menu-option {
    position: relative;
    display: block;
    width: 100%;
    font-family: inherit;
    user-select: none;

    &.is-divider {
      display: block;
      height: rem(1px);
      padding: 0;
      margin: rem(6px 0);
      background-color: rgba(black, 0.08);
    }

    &:not(.is-divider) {
      display: flex;
      flex-direction: column;
      min-height: rem(40px);
      font-size: $ui-dropdown-item-font-size;
      font-weight: normal;
      color: $primary-text-color;
      text-decoration: none;
      cursor: pointer;
      outline: none;

      &.is-active:not(.is-disabled),
      body[modality='keyboard'] &.is-active {
        background-color: $ui-menu-item-hover-color;
      }

      // A browser without :focus-within drops every selector in a list that contains it
      .ui-menu:not(:focus-within) &:hover:not(.is-disabled) {
        background-color: $ui-menu-item-hover-color;
      }

      &.is-disabled {
        color: $secondary-text-color;
        cursor: default;
        opacity: 0.5;

        .ui-menu-option-secondary-text {
          color: $secondary-text-color;
        }
      }

      & > * {
        flex-grow: 1;
      }
    }
  }

  .ui-menu-option .ui-menu-option-wrapper {
    display: flex;
    flex-direction: column;
    color: inherit;
    text-decoration: none;
    outline: none;

    & > * {
      flex-grow: 1;
    }
  }

  .ui-menu-option-content {
    display: flex;
    align-items: center;
    height: rem(40px);
    padding: rem(0 16px);
  }

  .ui-menu-option-icon {
    margin-right: rem(16px);
    font-size: rem(18px);
    color: $secondary-text-color;
  }

  .ui-menu-option-text {
    @include text-truncation;

    flex-grow: 1;
  }

  .ui-menu-option-secondary-text {
    flex-shrink: 0;
    margin-left: rem(4px);
    font-size: rem(13px);
    color: $hint-text-color;
  }

  .k-icon {
    top: 0px !important;
    margin: 0px 8px;
  }

</style>
