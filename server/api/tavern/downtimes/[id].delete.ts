export default defineDmDowntimeHandler((d, event) => d.remove(getRouterParam(event, 'id')))
