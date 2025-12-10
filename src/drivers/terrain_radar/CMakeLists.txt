
px4_add_module(
	MODULE drivers__terrain_radar
	MAIN terrain_radar
	STACK_MAIN 2048
	SRCS
		TerrainRadar.cpp
	DEPENDS
	)
