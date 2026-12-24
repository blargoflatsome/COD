// Undo a player's action: its time, gold, training and strike all go
export default defineDmDowntimeHandler((d, event) => d.undo(getRouterParam(event, 'id'), getRouterParam(event, 'character'), getRouterParam(event, 'entry')))
