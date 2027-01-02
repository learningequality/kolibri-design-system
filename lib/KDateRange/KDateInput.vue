<template>

  <div>
    <fieldset
      :aria-label="legendText"
      class="date-input-fieldset"
      :aria-describedby="inputId"
      aria-live="polite"
    >
      <KTextBox
        :ref="inputRef"
        :value="value"
        type="date"
        pattern="\d{4}-\d{2}-\d{2}"
        :label="legendText"
        autoComplete="off"
        :invalid="Boolean(errorMessage)"
        :showInvalidText="Boolean(errorMessage)"
        :invalidText="errorMessage"
        :floatingLabel="false"
        @input="handleInput"
      />
      <span class="k-date-vhidden">
        <span
          v-if="value"
          :id="inputId"
        >
          {{ dateDescription }}
        </span>
      </span>
    </fieldset>
  </div>

</template>


<script>

  import KTextBox from '../KTextbox';

  export default {
    name: 'KDateInput',
    components: {
      KTextBox,
    },
    props: {
      inputRef: {
        type: String,
        default: null,
      },
      legendText: {
        type: String,
        required: true,
      },
      errorMessage: {
        type: [String, Boolean],
        default: false,
      },
      value: {
        type: [Date, String],
        default: null,
      },
    },
    computed: {
      dateDescription() {
        if (this.value) {
          let valueAsDate = this.value;
          if (typeof this.value === 'string') {
            const [year, month, day] = this.value.split('-');
            valueAsDate = new Date(year, month - 1, day);
            valueAsDate.setFullYear(year);
          }
          return (
            this.legendText +
            ' ' +
            this.$formatDate(valueAsDate, {
              year: 'numeric',
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })
          );
        }
        return '';
      },
      inputId() {
        if (this.value) {
          return `DateDesc_${this._uid}`;
        }
        return '';
      },
    },
    mounted() {
      this.$nextTick(() => {
        const inputs = document.querySelectorAll('input[type = date]');
        for (const input of inputs) {
          input.addEventListener('click', this.disableNativeCalendar);
          input.addEventListener('focus', this.disableNativeCalendar);
        }
      });
    },
    methods: {
      handleInput(val) {
        // An emptied input reports '', but KDateRange uses null for "no date"
        this.$emit('updateDate', val || null);
      },
      disableNativeCalendar(e) {
        e.preventDefault();
      },
    },
  };

</script>


<style lang="scss" scoped>

  /* stylelint-disable */
  .date-input-fieldset {
    padding-bottom: 0;
    border: 0;
  }

  /* VISUALLY HIDDEN ITEMS */
  .k-date-vhidden {
    position: absolute;
    top: 0;
    width: 1px;
    height: 1px;
    padding: 0;
    overflow: hidden;
    clip: rect(1px, 1px, 1px, 1px);
    border: 0;
  }

  /* HIDES BROWSER NATIVE DATEPICKER */
  ::v-deep input[type='date'] {
    width: 150px;
    text-align: left;
    text-transform: uppercase !important;
    border: 0;
    -webkit-appearance: none;
    appearance: none;

    &::-webkit-inner-spin-button,
    &::-webkit-calendar-picker-indicator {
      display: none;
      visibility: hidden !important;
      appearance: none;
    }
    &:dir(rtl) {
      clip-path: inset(0 0 0 25px);
    }
    &:dir(ltr) {
      clip-path: inset(0 25px 0 0);
    }
  }

</style>
