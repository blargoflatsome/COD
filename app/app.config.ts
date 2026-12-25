export default defineAppConfig({
  ui: {
    colors: {
			primary: 'slatePrimary',
			secondary: 'slateSecondary',
			success: 'slateSuccess',
			info: 'slateInfo',
			warning: 'slateWarning',
			error: 'slateError',
			neutral: 'slateNeutral'
		},
    button: {
      compoundVariants: [
        // Solid neutral is white, and the theme's inverted text is white too
        { color: 'neutral', variant: 'solid', class: 'text-black' },
        // Raised from the gray cards: lighter on hover, sunk when pressed, flat when disabled
        { color: 'neutral', variant: 'subtle', class: 'text-highlighted ring-(--ui-text-muted) shadow-md hover:bg-(--ui-border-accented) hover:ring-(--ui-border-inverted) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-inverted active:translate-y-px active:bg-default active:shadow-none disabled:translate-y-0 disabled:bg-transparent disabled:text-default disabled:shadow-none disabled:ring-(--ui-border-accented)' },
      ],
    },
    header: {
      slots: {
        root: 'bg-transparent backdrop-blur border-b border-default h-(--ui-header-height) sticky top-0 z-50',
        toggle: 'text-white hover:text-black lg:block',
        content: 'lg:block',
        overlay: 'lg:block',
        title: 'shrink-0 font-bold text-xl text-white flex items-end gap-1.5',
      },
    },
    footer: {
      slots: {
        root: 'relative',
      }
    },  
    contentToc: {
      slots: {
        root: 'lg:fixed lg:top-0 lg:right-20 z-10 bg-default/75 lg:bg-[initial] backdrop-blur -mx-4 px-4 sm:px-6 sm:-mx-6 overflow-y-auto max-h-[calc(100dvh-2rem)]',
        title: 'text-white lg:hidden',
       },
    },
    main: {
      base: 'bg-default min-h-[calc(100vh-var(--ui-header-height))]'
    },
  }
})
