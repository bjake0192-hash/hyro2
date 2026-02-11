import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type DateRangeCalendarProps = {
  onDateRangeSelect: (startDate: Date | null, endDate: Date | null) => void;
  bookedDates: { start_date: string; end_date: string }[];
  minDate?: Date;
  minimumLeadTimeDays?: number;
};

export default function DateRangeCalendar({
  onDateRangeSelect,
  bookedDates,
  minDate = new Date(),
  minimumLeadTimeDays = 0
}: DateRangeCalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [hoveredDate, setHoveredDate] = useState<Date | null>(null);

  useEffect(() => {
    onDateRangeSelect(startDate, endDate);
  }, [startDate, endDate]);

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    // Adjust so Monday = 0, Tuesday = 1, ..., Sunday = 6
    const startingDayOfWeek = (firstDay.getDay() + 6) % 7;

    return { daysInMonth, startingDayOfWeek };
  };

  const isDateBooked = (date: Date) => {
    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);

    return bookedDates.some(booking => {
      const start = new Date(booking.start_date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(booking.end_date);
      end.setHours(0, 0, 0, 0);
      return checkDate >= start && checkDate <= end;
    });
  };

  const isDateDisabled = (date: Date) => {
    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const minimumAvailableDate = new Date(today);
    minimumAvailableDate.setDate(today.getDate() + minimumLeadTimeDays);
    minimumAvailableDate.setHours(0, 0, 0, 0);

    return checkDate < minimumAvailableDate || isDateBooked(date);
  };

  const isDateInRange = (date: Date) => {
    if (!startDate) return false;

    const checkEnd = hoveredDate && !endDate ? hoveredDate : endDate;
    if (!checkEnd) return false;

    const rangeStart = startDate < checkEnd ? startDate : checkEnd;
    const rangeEnd = startDate < checkEnd ? checkEnd : startDate;

    return date > rangeStart && date < rangeEnd;
  };

  const isDateSelected = (date: Date) => {
    if (!startDate) return false;
    if (startDate.toDateString() === date.toDateString()) return true;
    if (endDate && endDate.toDateString() === date.toDateString()) return true;
    return false;
  };

  const handleDateClick = (date: Date) => {
    if (isDateDisabled(date)) return;

    const clickedDate = new Date(date);
    clickedDate.setHours(0, 0, 0, 0);

    if (!startDate || (startDate && endDate)) {
      setStartDate(clickedDate);
      setEndDate(null);
    } else if (clickedDate < startDate) {
      setEndDate(startDate);
      setStartDate(clickedDate);
    } else {
      const hasBlockedDateInRange = bookedDates.some(booking => {
        const bookingStart = new Date(booking.start_date);
        bookingStart.setHours(0, 0, 0, 0);
        const bookingEnd = new Date(booking.end_date);
        bookingEnd.setHours(0, 0, 0, 0);
        return (bookingStart > startDate && bookingStart <= clickedDate) ||
               (bookingEnd >= startDate && bookingEnd < clickedDate);
      });

      if (hasBlockedDateInRange) {
        setStartDate(clickedDate);
        setEndDate(null);
      } else {
        setEndDate(clickedDate);
      }
    }
  };

  const previousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  };

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));
  };

  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentMonth);
  const monthYear = currentMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  const days = [];
  for (let i = 0; i < startingDayOfWeek; i++) {
    days.push(<div key={`empty-${i}`} className="h-10" />);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    const disabled = isDateDisabled(date);
    const selected = isDateSelected(date);
    const inRange = isDateInRange(date);

    days.push(
      <button
        key={day}
        type="button"
        onClick={() => !disabled && handleDateClick(date)}
        onMouseEnter={() => !disabled && setHoveredDate(date)}
        onMouseLeave={() => setHoveredDate(null)}
        disabled={disabled}
        className={`
          h-10 rounded-lg text-sm font-medium transition-all
          ${disabled
            ? 'text-slate-300 cursor-not-allowed bg-slate-50'
            : 'hover:bg-blue-500 hover:text-white cursor-pointer'}
          ${selected
            ? 'bg-gradient-to-br from-blue-500 to-cyan-500 text-white shadow-md'
            : inRange
              ? 'bg-blue-100'
              : disabled ? '' : 'text-slate-900'}
        `}
      >
        {day}
      </button>
    );
  }

  return (
    <div className="bg-white rounded-xl border-2 border-blue-200 p-4 shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={previousMonth}
          className="p-2 hover:bg-blue-100 rounded-lg transition-colors"
        >
          <ChevronLeft className="w-5 h-5 text-blue-600" />
        </button>
        <h3 className="font-semibold text-slate-900">{monthYear}</h3>
        <button
          type="button"
          onClick={nextMonth}
          className="p-2 hover:bg-blue-100 rounded-lg transition-colors"
        >
          <ChevronRight className="w-5 h-5 text-blue-600" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-2">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
          <div key={day} className="h-8 flex items-center justify-center text-xs font-medium text-slate-500">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days}
      </div>

      <div className="mt-4 pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between text-sm">
          <div>
            <span className="text-slate-600">Start:</span>{' '}
            <span className="font-semibold text-slate-900">
              {startDate ? startDate.toLocaleDateString('en-GB') : 'Not selected'}
            </span>
          </div>
          <div>
            <span className="text-slate-600">End:</span>{' '}
            <span className="font-semibold text-slate-900">
              {endDate ? endDate.toLocaleDateString('en-GB') : 'Not selected'}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex gap-2 text-xs">
        <div className="flex items-center gap-1">
          <div className="w-4 h-4 bg-gradient-to-br from-blue-500 to-cyan-500 rounded"></div>
          <span className="text-slate-600">Selected</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-4 h-4 bg-blue-100 rounded"></div>
          <span className="text-slate-600">In Range</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-4 h-4 bg-slate-50 border border-slate-200 rounded"></div>
          <span className="text-slate-600">Unavailable</span>
        </div>
      </div>
    </div>
  );
}
