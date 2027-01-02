<template>

  <KModal
    :cancelText="cancelText"
    :title="title"
    :submitText="submitText"
    :size="modalSize"
    :submitDisabled="disabled"
    data-testid="dateRangeModal"
    @submit="onSubmit"
    @cancel="$emit('cancel')"
  >
    <div>
      <!-- @slot Description of modal -->
      <slot name="description">
        <p
          id="modal-description"
          ref="description"
          class="description"
        >
          {{ description }}
        </p>
      </slot>
      <div class="date-inputs">
        <div class="left-input">
          <KDateInput
            :value="dateRange.start"
            inputRef="dateStartRangeInput"
            :errorMessage="invalidStartErrorMessage"
            :legendText="startDateLegendText"
            data-testid="startDate"
            @updateDate="debouncedSetStartDate"
          />
        </div>
        <div class="right-input">
          <KDateInput
            :value="dateRange.end"
            inputRef="dateEndRangeInput"
            :errorMessage="invalidEndErrorMessage"
            :legendText="endDateLegendText"
            data-testid="endDate"
            @updateDate="debouncedSetEndDate"
          />
        </div>
      </div>
      <div>
        <KDateCalendar
          :firstAllowedDate="firstAllowedDay"
          :lastAllowedDate="lastAllowedDate"
          :selectedStartDate="createDate(dateRange.start)"
          :selectedEndDate="createDate(dateRange.end)"
          :previousMonthText="previousMonthText"
          :nextMonthText="nextMonthText"
          v-bind.sync="dateRange"
          @updateSelectedDates="setSelectedDatesFromCalendar"
        />
      </div>
    </div>
  </KModal>

</template>


<script>

  // eslint-disable-next-line small-import/no-full-import
  import { format, startOfDay, startOfToday } from 'date-fns';
  import { interpret } from 'xstate';
  import get from 'lodash/get';
  import debounce from 'lodash/debounce';
  import KModal from '../KModal';
  import KDateCalendar from './KDateCalendar';
  import KDateInput from './KDateInput';
  import { validationMachine, initialContext } from './ValidationMachine';
  import validationConstants from './validationConstants';

  export default {
    name: 'KDateRange',
    components: {
      KModal,
      KDateInput,
      KDateCalendar,
    },
    props: {
      /**
       * Constrains the selection to after this date, disabling dates prior
       */
      firstAllowedDate: {
        type: Date,
        default: null,
      },
      /**
       * Constrains date selection to before this date, disabling dates after
       */
      lastAllowedDate: {
        type: Date,
        default: new Date(),
      },
      /**
       *  Default value of start date
       */
      defaultStartDate: {
        type: Date,
        default: null,
      },
      /**
       *  Default value of end date
       */
      defaultEndDate: {
        type: Date,
        default() {
          return startOfToday();
        },
      },
      /**
       *  Submission text of modal
       */
      submitText: {
        type: String,
        required: true,
      },
      /**
       *  Cancellation text of modal
       */
      cancelText: {
        type: String,
        required: true,
      },
      /**
       *  Title of modal
       */
      title: {
        type: String,
        required: true,
      },
      /**
       *  Description of modal
       */
      description: {
        type: [String, null],
        default: null,
      },
      /**
       *  Start date input label
       */
      startDateLegendText: {
        type: String,
        required: true,
      },
      /**
       *  End date input label
       */
      endDateLegendText: {
        type: String,
        required: true,
      },
      /**
       *  label for previous month button
       */
      previousMonthText: {
        type: String,
        required: true,
      },
      /**
       *  label for next month button
       */
      nextMonthText: {
        type: String,
        required: true,
      },
      /**
       *  Validation machine error messages
       *  bound to validationConstants.js
       */
      [validationConstants.MALFORMED]: {
        type: String,
        required: true,
      },
      [validationConstants.START_DATE_AFTER_END_DATE]: {
        type: String,
        required: true,
      },
      [validationConstants.FUTURE_DATE]: {
        type: String,
        required: true,
      },
      [validationConstants.DATE_BEFORE_FIRST_ALLOWED]: {
        type: String,
        required: true,
      },
    },
    data() {
      return {
        dateRange: {
          start: this.defaultStartDate ? format(this.defaultStartDate, 'YYYY-MM-DD') : null,
          end:
            this.defaultStartDate && this.defaultEndDate
              ? format(this.defaultEndDate, 'YYYY-MM-DD')
              : null,
        },
        modalSize: 480,
        validationMachine: null,
        invalidStartErrorMessage: '',
        invalidEndErrorMessage: '',
      };
    },
    computed: {
      // Days are compared at midnight, so a firstAllowedDate with a time would exclude its own day
      firstAllowedDay() {
        return this.firstAllowedDate && startOfDay(this.firstAllowedDate);
      },
      // Modal submit button is disabled if this function returns true
      disabled() {
        return (
          Boolean(this.invalidStartErrorMessage) ||
          Boolean(this.invalidEndErrorMessage) ||
          this.isPlaceholder(this.dateRange.start) ||
          this.isPlaceholder(this.dateRange.end)
        );
      },
    },
    created() {
      this.debouncedSetStartDate = debounce(this.setStartDate, 750);
      this.debouncedSetEndDate = debounce(this.setEndDate, 750);
      const currentContext = {
        startDate: this.dateRange.start,
        endDate: this.dateRange.end,
        lastAllowedDate: this.lastAllowedDate,
        firstAllowedDate: this.firstAllowedDay,
      };
      this.validationMachine = interpret(
        validationMachine.withContext({ ...initialContext, ...currentContext }),
      );
      this.validationMachine.start();

      /** On every transition of the machine, we will revalidate and update our messages */
      this.validationMachine.onTransition(() => {
        this.getInvalidStartErrorMessage();
        this.getInvalidEndErrorMessage();
      });
    },
    methods: {
      onSubmit() {
        /**
         * Emitted when the submit button or the enter key is pressed
         */
        this.$emit('submit', {
          start: this.createDate(this.dateRange.start),
          end: this.createDate(this.dateRange.end),
        });
      },
      /** Updates dateRange object with dates selected through calendar click */
      setSelectedDatesFromCalendar(dates) {
        // Pending changes from the inputs are older than this selection
        this.debouncedSetStartDate.cancel();
        this.debouncedSetEndDate.cancel();
        this.dateRange = {
          start: this.getDateString(dates['start']),
          end: this.getDateString(dates['end']),
        };
        this.validationMachine.send('REVALIDATE', {
          startDate: this.dateRange.start,
          endDate: this.dateRange.end,
        });
      },
      /** Checks if dateStr is equal to the placeholder. If so, submit should be disabled */
      isPlaceholder(dateStr) {
        return dateStr === null;
      },
      getDateString(date) {
        if (!date) {
          return null;
        }
        return format(date, 'YYYY-MM-DD');
      },
      /** Returns startDateInvalid message from validation machine */
      invalidStart() {
        return this.validationMachine._state.context.startDateInvalid;
      },
      /** Returns endDateInvalid message from validation machine */
      invalidEnd() {
        return this.validationMachine._state.context.endDateInvalid;
      },
      /**
       *  Maps the value of invalidStart to validationConstants
       *  and sets the start date error message to the
       *  corresponding error message
       */
      getInvalidStartErrorMessage() {
        this.invalidStartErrorMessage = get(this, this.invalidStart(), '');
      },
      /**
       *  Maps the value of invalidEnd to validationConstants
       *  and sets the end date error message to the
       *  corresponding error message
       */
      getInvalidEndErrorMessage() {
        this.invalidEndErrorMessage = get(this, this.invalidEnd(), '');
      },
      createDate(dateStr) {
        if (!dateStr) {
          return null;
        }
        const [year, month, day] = dateStr.split('-');
        const newDate = startOfDay(new Date(year, month - 1, day));
        return newDate;
      },
      /** Updates start date with input from textbox */
      setStartDate(newVal) {
        // If new start date is later than the current end date, end date should be null
        const start = this.createDate(newVal);
        const end = this.createDate(this.dateRange.end);
        const startAfterEnd = end && start > end;
        // Update date range and send dates to validation machine
        this.dateRange = {
          start: newVal,
          end: startAfterEnd ? null : this.dateRange.end,
        };
        this.validationMachine.send('REVALIDATE', {
          startDate: newVal,
          endDate: startAfterEnd ? null : this.dateRange.end,
        });
      },
      /** Updates end date with input from textbox */
      setEndDate(newVal) {
        this.dateRange = { start: this.dateRange.start, end: newVal };
        this.validationMachine.send('REVALIDATE', { endDate: newVal });
      },
    },
  };

</script>


<style lang="css" scoped>

  .description {
    margin-top: 0;
    font-size: 15px;
    font-style: normal;
    font-weight: 400;
    color: #3a3a3a;
  }

  .date-inputs {
    margin-left: -15px;
  }

  .left-input {
    display: inline-block;
    width: 49%;
  }

  .right-input {
    display: inline-block;
    width: 49%;
  }

</style>
