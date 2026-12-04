export type IsoRange = {
  startIso: string;
  endIso: string;
};

export const getLocalDayRange = (date: Date = new Date()): IsoRange => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 1);

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString()
  };
};
