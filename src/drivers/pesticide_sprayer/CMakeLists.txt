
px4_add_module(
	MODULE drivers__pesticide_sprayer
	MAIN pesticide_sprayer
	STACK_MAIN 2048
	SRCS
		PesticideSprayer.cpp
	DEPENDS
	)
