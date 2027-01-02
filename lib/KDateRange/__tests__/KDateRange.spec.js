import Vue from 'vue';
import { mount } from '@vue/test-utils';
import KDateRange from '../index';
import KDateCalendar from '../KDateCalendar';
import validationConstants from '../validationConstants';

const DEFAULT_PROPS = {
  title: 'Select a date range',
  submitText: 'Generate',
  cancelText: 'Cancel',
  description: 'Test Description',
  defaultStartDate: new Date(2022, 8, 1),
  firstAllowedDate: new Date(2022, 0, 1),
  lastAllowedDate: new Date(),
  [validationConstants.MALFORMED]: 'Please enter a valid date',
  [validationConstants.START_DATE_AFTER_END_DATE]: 'End date cannot before start date',
  [validationConstants.FUTURE_DATE]: 'Cannot select a future date',
  [validationConstants.DATE_BEFORE_FIRST_ALLOWED]: 'Date must be after 01/01/2022',
};

function makeKDateRangeWrapper(kDateRangeProps = {}) {
  return mount(KDateRange, {
    propsData: { ...DEFAULT_PROPS, ...kDateRangeProps },
  });
}

function getKDateRangeElements(wrapper) {
  return {
    startDate: () => wrapper.find('[data-testid="startDate"]'),
    endDate: () => wrapper.find('[data-testid="endDate"]'),
    kModal: () => wrapper.find('[data-testid="dateRangeModal"]'),
  };
}

describe('KDateRange component', () => {
  let wrapper;
  beforeAll(() => {
    wrapper = makeKDateRangeWrapper();
  });

  it(`smoke test`, () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('modal submit should be disabled if there is no start and end date', async () => {
    wrapper.vm.setStartDate('');
    wrapper.vm.setEndDate('');
    const submitDisabled = wrapper.vm.disabled;
    expect(submitDisabled).toBeTruthy();
  });

  it('modal submit should be disabled if there is a start date, but no end date', async () => {
    wrapper.vm.setStartDate('2022-01-10');
    wrapper.vm.setEndDate('');
    const submitDisabled = wrapper.vm.disabled;
    expect(submitDisabled).toBeTruthy();
  });

  it('modal submit should be disabled if there is an end date, but no start date', async () => {
    wrapper.vm.setStartDate('');
    wrapper.vm.setEndDate('2022-01-10');
    const submitDisabled = wrapper.vm.disabled;
    expect(submitDisabled).toBeTruthy();
  });

  it('modal submit should not be disabled if there a valid start and end date', async () => {
    wrapper.vm.setStartDate('2022-01-02');
    wrapper.vm.setEndDate('2022-01-09');
    const submitDisabled = wrapper.vm.disabled;
    expect(submitDisabled).toBeFalsy();
  });

  it('dateRange start and end inputs should update if selection is made through a calendar click', async () => {
    const start = new Date(2022, 8, 1);
    const end = new Date(2022, 11, 1);
    await wrapper.vm.setSelectedDatesFromCalendar({ start: start, end: end });
    const startDate = getKDateRangeElements(wrapper).startDate();
    const endDate = getKDateRangeElements(wrapper).endDate();
    expect(startDate.props().value).toEqual(wrapper.vm.getDateString(start));
    expect(endDate.props().value).toEqual(wrapper.vm.getDateString(end));
  });

  it('on submission, the submit event should be emitted', async () => {
    const kModal = getKDateRangeElements(wrapper).kModal();
    kModal.vm.$emit('submit');
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted().submit).toBeTruthy();
  });
});

describe('KDateRange firstAllowedDate with a time of day', () => {
  let wrapper;
  beforeEach(() => {
    wrapper = makeKDateRangeWrapper({
      firstAllowedDate: new Date(2022, 0, 1, 14, 0),
      lastAllowedDate: new Date(2022, 0, 31),
      defaultStartDate: null,
    });
  });

  it('allows the day of firstAllowedDate', () => {
    wrapper.vm.setStartDate('2022-01-01');
    wrapper.vm.setEndDate('2022-01-05');
    expect(wrapper.vm.invalidStartErrorMessage).toBe('');
    expect(wrapper.vm.disabled).toBe(false);
  });

  it('rejects the day before firstAllowedDate', () => {
    wrapper.vm.setStartDate('2021-12-31');
    wrapper.vm.setEndDate('2022-01-05');
    expect(wrapper.vm.invalidStartErrorMessage).toBe(
      DEFAULT_PROPS[validationConstants.DATE_BEFORE_FIRST_ALLOWED],
    );
  });

  it('does not disable the day of firstAllowedDate in the calendar', () => {
    const days = wrapper.findAll('.calendar-month-right li').wrappers;
    const firstDay = days.find(li => li.text().split(/\s+/)[0] === '1');
    const lastDayBefore = wrapper
      .findAll('.calendar-month-left li')
      .wrappers.find(li => li.text().split(/\s+/)[0] === '31');
    expect(firstDay.find('button').attributes('disabled')).toBeUndefined();
    expect(lastDayBefore.find('button').attributes('disabled')).toBe('disabled');
  });
});

describe('KDateRange clearing a date', () => {
  const START = '2022-01-10';
  const END = '2022-01-15';
  let wrapper;

  async function enterDate(testId, value) {
    wrapper.find(`[data-testid="${testId}"] input`).setValue(value);
    jest.advanceTimersByTime(750);
    await wrapper.vm.$nextTick();
  }

  beforeEach(async () => {
    jest.useFakeTimers();
    wrapper = makeKDateRangeWrapper({
      lastAllowedDate: new Date(2022, 0, 31),
      defaultStartDate: null,
      defaultEndDate: null,
    });
    await enterDate('startDate', START);
    await enterDate('endDate', END);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    ['startDate', { start: null, end: END }],
    ['endDate', { start: START, end: null }],
  ])('clearing %s disables submit and keeps the other date', async (testId, expected) => {
    expect(wrapper.vm.disabled).toBe(false);
    await enterDate(testId, '');
    expect({ ...wrapper.vm.dateRange }).toEqual(expected);
    expect(wrapper.vm.disabled).toBe(true);
    expect(wrapper.vm.invalidStartErrorMessage).toBe('');
    expect(wrapper.vm.invalidEndErrorMessage).toBe('');
    expect(wrapper.find(`[data-testid="${testId}"] [id^="DateDesc_"]`).exists()).toBe(false);
  });

  it('clearing a rejected date removes its error message', async () => {
    await enterDate('endDate', '2022-02-01');
    expect(wrapper.vm.invalidEndErrorMessage).toBe(DEFAULT_PROPS[validationConstants.FUTURE_DATE]);
    await enterDate('endDate', '');
    expect(wrapper.vm.invalidEndErrorMessage).toBe('');
  });

  it('entering a date again enables submit', async () => {
    await enterDate('startDate', '');
    await enterDate('startDate', START);
    expect(wrapper.vm.disabled).toBe(false);
  });

  it('keeps a date picked in the calendar right after clearing', async () => {
    wrapper.find('[data-testid="startDate"] input').setValue('');
    wrapper.vm.setSelectedDatesFromCalendar({ start: new Date(2022, 0, 5), end: null });
    jest.advanceTimersByTime(750);
    await wrapper.vm.$nextTick();
    expect({ ...wrapper.vm.dateRange }).toEqual({ start: '2022-01-05', end: null });
  });
});

const KDATECALENDAR_PROPS = {
  firstAllowedDate: new Date(2022, 0, 1),
  lastAllowedDate: new Date(2022, 10, 1),
  selectedStartDate: new Date(2022, 8, 1),
  selectedEndDate: new Date(2022, 10, 1),
  previousMonthText: 'Previous Month',
  nextMonthText: 'Next Month',
};

function makeKDateCalendarWrapper(kDateCalendarProps = {}) {
  return mount(KDateCalendar, {
    propsData: { ...KDATECALENDAR_PROPS, ...kDateCalendarProps },
  });
}

function getKDateCalendarElements(wrapper) {
  return {
    previousMonthDisplay: () => wrapper.find('[data-testid="previousMonth"]'),
    currentMonthDisplay: () => wrapper.find('[data-testid="currentMonth"]'),
  };
}

describe('KDateCalendar component', () => {
  let wrapper;
  beforeAll(() => {
    wrapper = makeKDateCalendarWrapper();
  });

  it(`smoke test`, () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('the month and year display on the left-side calendar view should display the previous month of the lastAllowedDate', async () => {
    const previousMonthDisplay = getKDateCalendarElements(wrapper).previousMonthDisplay();
    const lastAllowedDate = wrapper.props().lastAllowedDate;
    const previousMonth = new Date(lastAllowedDate);
    previousMonth.setMonth(lastAllowedDate.getMonth() - 1);
    const date = Vue.prototype.$formatDate(previousMonth, { month: 'long', year: 'numeric' });
    expect(previousMonthDisplay.text()).toBe(date);
  });

  it('the month and year display on the right-side calendar view should display the current month of the lastAllowedDate', async () => {
    const currentMonthDisplay = getKDateCalendarElements(wrapper).currentMonthDisplay();
    const lastAllowedDate = wrapper.props().lastAllowedDate;
    const date = Vue.prototype.$formatDate(lastAllowedDate, { month: 'long', year: 'numeric' });
    expect(currentMonthDisplay.text()).toBe(date);
  });
});
