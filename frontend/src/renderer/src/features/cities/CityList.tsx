import { useLocations } from '../../state/locations'   // saved cities + active city + actions
import CityCard from './CityCard'                      // one card
import { useCitySummaries } from './useCitySummaries'  // loads the numbers for all cards
import './cities.css'                                  // styles for this feature

function CityList(): React.JSX.Element {
  // From the store: the saved cities, which one is active, and the actions.
  const { savedCities, activeCityId, setActiveCity, removeCity } = useLocations()

  // The numbers for every card, loaded together.
  const { data, loading } = useCitySummaries(savedCities)

  return (
    <div className="city-list">
      {/* One card per saved city, in the order they were saved. */}
      {savedCities.map((city) => (
        <CityCard
          key={city.id}
          city={city}
          data={data[city.id]}
          loading={loading}
          isActive={city.id === activeCityId}            // highlight the active one
          canRemove={savedCities.length > 1}             // the last city can not be removed
          onSelect={() => setActiveCity(city.id)}        // clicking switches the dashboard city
          onRemove={() => removeCity(city.id)}           // the × deletes it
        />
      ))}
    </div>
  )
}

export default CityList // lets the Dashboard import it