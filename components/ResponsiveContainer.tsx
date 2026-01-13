import { View, StyleSheet, Platform, ViewStyle } from 'react-native';
import { Colors } from '../constants/Colors';

type Props = {
    children: React.ReactNode;
    style?: ViewStyle;
};

export function ResponsiveContainer({ children, style }: Props) {
    return (
        <View style={styles.outerContainer}>
            <View style={[styles.innerContainer, style]}>
                {children}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    outerContainer: {
        flex: 1,
        width: '100%',
        backgroundColor: 'transparent',
    },
    innerContainer: {
        flex: 1,
        width: '100%',
    },
});
