import {
  useState,
  type KeyboardEvent,
  type ChangeEvent,
  useMemo,
} from "react";

import {
  useNavigate,
  useParams
} from "react-router";

import { useQuery } from "@tanstack/react-query";

import weatherApi from "../../doc/axios";
import dayjs from "dayjs";
import WeatherWeek from "../weatherWeek/weatherWeek";
import styles from "./weatherBoard.module.css";
import type { DayGeneralInfo } from "../../util/types";


const WeatherBoard = () => {

  const [cityInput, setCityInput] = useState<string | null>("Chisinau") // input
  const [city, setCity] = useState<string | null>(cityInput);

  const navigate = useNavigate();
  const { dayForecast } = useParams();

  const selectedDay = dayForecast?.endsWith("-forecast") ? dayForecast?.replace(/-forecast$/, "") : null;

  const handleCityChange = (e: ChangeEvent<HTMLInputElement>) => {
    setCityInput(e.target.value);
  }
  const handleKeyUp = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.code === "Enter") {
      setCity(cityInput);
    }
  };

  function groupDays(list: any) {
    return (
      list.reduce(

        (groups: any, item: any) => {
          const dayName = dayjs.unix(item.dt).format("dddd");

          const forecasts = groups.get(dayName) ?? [];
          const { dt, dt_txt, main: { temp, temp_max, temp_min, humidity }, weather: [{ icon, description }] } = item;
          forecasts.push({ dt, dt_txt, temp, temp_max, temp_min, humidity, icon, description });
          groups.set(dayName, forecasts);
          return groups;
        }, new Map()
      )
    );
  }

  function weekdaysGeneral(collection: DayGeneralInfo) {
    if (!collection) return;
    const forecasts: Array<{}> = [];
    collection.forEach((forecast: any, dayName: string) => {
      const first = forecast[0];
      forecasts.push({
        day: dayName,
        dayH: first.dt,
        dayT: first.temp,
        icon: first.icon,
        humid: first.humidity,
      });
    });
    return forecasts;
  }

  const { data, isPending, isError, error } = useQuery({
    queryKey: ["forecast", city],
    enabled: Boolean(city),
    queryFn: async ({ signal }) => {

      const { data: { coord: { lat, lon } } } = await weatherApi.get("/weather", { params: { q: city, }, signal });
      const { data } = await weatherApi.get("/forecast", { params: { lat, lon }, signal });
      return data;
    },
    select: ({ city: { country }, list }) => {
      const grouped = groupDays(list); // Map collection of weekdays + hourly forecasts

      return { city, country, grouped }; //-> data obj
    }
  });

  const weekForecast = useMemo(() => {
    if (!data) return;
    return weekdaysGeneral(data?.grouped);
  }, [data]);

  if (isPending) return <p>Loading...</p>;
  if (isError) return <p>Could not load weather:{error?.message}</p>;

  return (
    <div className={styles.weatherBoard}>

      <input className={styles.city}
        type="text"
        id="city"
        value={cityInput ? cityInput : ""}
        onChange={handleCityChange}
        onKeyUp={handleKeyUp}
        placeholder="City:"
      />

      {/* =================   WEEK  =================== */}

      <div className={styles.weekdays}>

        {weekForecast?.map((day) => (
          <WeatherWeek
            key={day.day}
            day={day.dayH}
            dtemp={day.dayT}
            iconUrl={`https://openweathermap.org/payload/api/media/file/${day.icon}.png`}
            humidity={day.humid}
            onSelect={() => navigate(`/${city}/week/${day.day}`)}
            expanded={selectedDay === day.day}
          />
        ))}
      </div>
    </div>
  );
}
export default WeatherBoard;
